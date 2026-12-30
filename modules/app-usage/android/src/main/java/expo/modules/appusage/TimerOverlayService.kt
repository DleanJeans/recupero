package expo.modules.appusage

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.PixelFormat
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject

/**
 * Floating timer pill drawn over other apps while a Recupero timer runs and Recupero itself is in the
 * background. It is a foreground service so Android keeps it alive; JS hands over the running timers and
 * says when to show or hide it. Drag to move, tap to open Recupero.
 */
class TimerOverlayService : Service() {
  /** A need the timer is filling: its level at `at`, and how long from `at` until it is full. */
  private class Fill(val emoji: String, val label: String, val level: Double, val fullInMs: Double, val at: Long)

  /** The behavior's level before this timer started: XP into the level and the level's size (1 XP per timer minute). */
  private class Level(val inLevel: Double, val forLevel: Double)

  /** A sub-behavior the app's time can go to (e.g. Recupero / Lyricsionary / Others under Claude). */
  private class Sub(val id: String, val emoji: String, val label: String, val color: Int, val level: Level?, val rank: String?, val image: String? = null)

  private class Timer(val name: String, val start: Long, val fill: Fill?, val icon: String?, val level: Level?, val note: String?, val tracksApp: Boolean, val appPackage: String? = null, val moreFills: List<Fill> = emptyList(), val levelIcon: String? = null, val levelImage: String? = null, val levelColor: Int? = null, val levelLabel: String? = null, val subs: List<Sub> = emptyList(), val link: String? = null) {
    /** Every need this timer fills (a behavior can fill several). */
    val fills: List<Fill> get() = listOfNotNull(fill) + moreFills
  }

  /** One need's row in the card: emoji, name, filling bar, % (or a dimmed tick once full). */
  private class NeedRow(
    val row: LinearLayout,
    val emoji: TextView,
    val label: TextView,
    val bar: BarView,
    val percent: TextView,
  )

  /** What a need row shows right now. */
  private class RowData(val emoji: String, val label: String, val share: Float, val color: Int, val full: Boolean, val image: String? = null, val textColor: Int? = null)

  /**
   * One timer's card. Row 1: the behavior's icon (the tracked app's launcher icon, else its emoji), name and time.
   * Row 2: the need it fills (emoji, name, a filling bar, %), or the behavior's level progress without a need.
   */
  private class Bubble(
    val root: LinearLayout,
    val top: LinearLayout,
    val iconImage: ImageView,
    val iconEmoji: TextView,
    val name: TextView,
    val time: TextView,
    /** Holds one NeedRow per need under the name row. */
    val extra: LinearLayout,
    /** Docked mode: the app icon over up to three need rings (+N for the rest), in a slim column. */
    val tab: LinearLayout,
    val tabImage: ImageView,
    val tabEmoji: TextView,
    val tabRings: List<RingView>,
    val tabMore: TextView,
    /** One chip per sub-behavior, under the name row (only for apps with subs). */
    val chips: LinearLayout,
  ) {
    val chipViews = mutableListOf<Pair<String, TextView>>()
    val rows = mutableListOf<NeedRow>()
    var hasExtra = false
  }


  private val handler = Handler(Looper.getMainLooper())
  /** The sub the app's time goes to now, and when each sub took over during this session (for "42m" per chip and the leave toast). */
  private var activeSubId: String? = null
  private val segments = mutableListOf<Pair<String, Long>>()
  /** The app and start of the sub session, kept after leaving so coming back within the resume grace continues it. */
  private var sessionPackage: String? = null
  private var sessionStart = 0L
  private var toastView: View? = null
  private val hideToast = Runnable { dismissToast() }
  private var toastLayout: WindowManager.LayoutParams? = null
  private var toastAnim: android.animation.ValueAnimator? = null
  /** Timers Recupero hands over. */
  private var jsTimers: List<Timer> = emptyList()
  /** The app in front that helps a need (see NeedAppOverlay); drawn as one more timer unless a Recupero timer already watches it. */
  private var appTimer: Timer? = null
  private val timers: List<Timer>
    get() {
      val auto = appTimer
      return if (auto != null && jsTimers.none { it.appPackage == auto.appPackage }) jsTimers + auto else jsTimers
    }
  private var windowManager: WindowManager? = null
  private var container: LinearLayout? = null
  private val bubbles = mutableListOf<Bubble>()
  private var params: WindowManager.LayoutParams? = null
  private var wantVisible = false
  private var attached = false
  /** Dismissed, or shown/hidden by the user. Saved, so a new service or Recupero opening keeps it. */
  private var choice = OverlayChoice()
  private var lastNotificationText = ""
  private var posX = 0
  private var posY = 0
  /** Still at the default spot, centred at the top (posX is only used once the user moved it). */
  private var centered = true
  /** -1 docked to the left edge, 1 to the right edge, 0 free. A docked timer shows as a slim tab. */
  private var docked = 0
  /** A docked tab tapped open as the full card for a few seconds. */
  private var peek = false
  private val unpeek = Runnable {
    peek = false
    applyModes()
  }

  private val tick = object : Runnable {
    override fun run() {
      render()
      handler.postDelayed(this, 1000)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
    windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
    // Where the user left it (position, docked side) survives restarts; the default is top centre.
    val saved = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    centered = saved.getBoolean("centered", true)
    docked = saved.getInt("docked", 0)
    posX = saved.getInt("posX", 0)
    posY = saved.getInt("posY", dp(48))
    choice = OverlayChoice.load(this)
  }

  private fun saveChoice() {
    choice.save(this)
  }

  /** Shown or hidden from Recupero itself (Settings, Timer screen). It draws once Recupero is in the background. */
  fun setShownByUser(show: Boolean) {
    choice.setShown(show, defaultShown())
    saveChoice()
    handler.post {
      render()
      refreshNotification()
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_TOGGLE) {
      choice.toggle(defaultShown())
      saveChoice()
      // The button is only reachable while Recupero is in the background.
      if (overlayShown()) wantVisible = true
      handler.post {
        render()
        refreshNotification()
      }
      return START_NOT_STICKY
    }
    if (intent?.action == ACTION_APP_LEAVE) {
      val left = appTimer
      appTimer = null
      handler.post {
        if (left != null && left.subs.isNotEmpty() && choice.shown(true)) showLeaveToast(left, System.currentTimeMillis())
        if (timers.isEmpty() && toastView == null) stopSelf() else render()
      }
      return START_NOT_STICKY
    }
    if (intent?.action == ACTION_APP_ENTER) {
      appTimer = parseAppTimer(intent) ?: appTimer
      // A dismissed overlay stays dismissed when switching apps; only the user showing it again brings it back.
      wantVisible = true
      if (!enterForeground()) return START_NOT_STICKY
      handler.removeCallbacks(tick)
      handler.post(tick)
      return START_NOT_STICKY
    }
    val json = intent?.getStringExtra(EXTRA_TIMERS)
    if (json == null) {
      if (appTimer == null) stopSelf()
      return START_NOT_STICKY
    }
    jsTimers = parse(json)
    if (intent.hasExtra(EXTRA_VISIBLE)) {
      // Only whether Recupero is in the background; a dismiss stays until the user shows it again.
      wantVisible = intent.getBooleanExtra(EXTRA_VISIBLE, false)
    }
    if (timers.isEmpty()) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (!enterForeground()) return START_NOT_STICKY
    handler.removeCallbacks(tick)
    handler.post(tick)
    return START_NOT_STICKY
  }

  /** Goes foreground with the notification. Stops the service (false) when Android refuses. */
  private fun enterForeground(): Boolean {
    try {
      val notification = buildNotification()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      } else {
        startForeground(NOTIFICATION_ID, notification)
      }
      return true
    } catch (error: Exception) {
      Log.w(TAG, "startForeground refused", error)
      stopSelf()
      return false
    }
  }

  /** Drops the Recupero timers (they all ended); stays up while an app's automatic overlay is showing. */
  fun clearTimers() {
    handler.post {
      jsTimers = emptyList()
      if (appTimer == null) stopSelf() else render()
    }
  }

  /** The need the app in front fills, from its level at `at` minus decay since, then rising while it is used. */
  private fun parseAppTimer(intent: Intent): Timer? {
    val packageName = intent.getStringExtra(EXTRA_APP_PACKAGE) ?: return null
    val json = intent.getStringExtra(EXTRA_APP_JSON) ?: return null
    return try {
      val item = JSONObject(json)
      val start = intent.getLongExtra(EXTRA_APP_START, System.currentTimeMillis())
      val need = item.optJSONObject("need")
      val fullMinutes = need?.optDouble("fullMinutes", 0.0) ?: 0.0
      val fill = if (need != null && fullMinutes > 0) {
        val decayed = need.getDouble("level") - need.optDouble("decayPerHour", 0.0) * Math.max(0L, start - need.getLong("at")) / 3600000.0
        val level = decayed.coerceIn(0.0, 100.0)
        Fill(need.getString("emoji"), need.getString("label"), level, (100.0 - level) / (100.0 / fullMinutes) * 60000.0, start)
      } else {
        null
      }
      val icon = item.optString("icon", "").ifEmpty { null } ?: need?.optString("emoji", "")?.ifEmpty { null }
      val subs = parseSubs(item.optJSONArray("subs"))
      if (subs.isNotEmpty()) startSubSession(packageName, start, subs, item.optString("activeSubId", "").ifEmpty { null })
      Timer(item.getString("name"), start, fill, icon, null, null, true, packageName, subs = subs, link = item.optString("link", "").ifEmpty { null })
    } catch (error: Exception) {
      Log.w(TAG, "Bad app overlay", error)
      null
    }
  }

  /** [{ id, emoji, label, color, ring?: { text, inLevel, forLevel } }] from JS; bad entries are skipped. */
  private fun parseSubs(array: JSONArray?): List<Sub> {
    if (array == null) return emptyList()
    return (0 until array.length()).mapNotNull { index ->
      try {
        val item = array.getJSONObject(index)
        val color = try { Color.parseColor(item.optString("color", "#4ADE80")) } catch (error: Exception) { GREEN }
        val ring = item.optJSONObject("ring")
        val level = ring?.let { Level(it.optDouble("inLevel", 0.0), it.optDouble("forLevel", 0.0)) }?.takeIf { it.forLevel > 0 }
        Sub(item.getString("id"), item.optString("emoji", "•"), item.optString("label", ""), color, level, ring?.optString("text", "")?.ifEmpty { null }, item.optString("image", "").ifEmpty { null })
      } catch (error: Exception) {
        null
      }
    }
  }

  /**
   * A new session starts on the sub picked last (saved natively), else the one JS suggests, else the first, and saves
   * that as a mark at the session start. Coming back within the resume grace keeps the session's segments.
   */
  private fun startSubSession(packageName: String, start: Long, subs: List<Sub>, suggested: String?) {
    val ids = subs.map { it.id }
    val saved = SubMarks.active(this, packageName)
    val resumed = sessionPackage == packageName && sessionStart == start && segments.isNotEmpty()
    if (resumed && activeSubId in ids) return
    sessionPackage = packageName
    sessionStart = start
    val pick = listOf(saved, suggested, ids.first()).firstOrNull { it != null && it in ids }!!
    activeSubId = pick
    segments.clear()
    segments.add(pick to start)
    SubMarks.record(this, packageName, pick, start, auto = pick == saved && SubMarks.activeIsAuto(this, packageName))
  }

  /** Switches the app's time to another sub from now on (a chip tap, a tab ring tap, or Recupero). */
  private fun selectSub(timer: Timer, subId: String) {
    val packageName = timer.appPackage ?: return
    if (subId == activeSubId) return
    val now = System.currentTimeMillis()
    activeSubId = subId
    segments.add(subId to now)
    SubMarks.record(this, packageName, subId, now)
    render()
  }

  /** Called when Recupero picks a sub while the overlay shows that app. */
  fun onActiveSubChanged(packageName: String, subId: String) {
    handler.post {
      val timer = appTimer ?: return@post
      if (timer.appPackage != packageName || subId == activeSubId || timer.subs.none { it.id == subId }) return@post
      activeSubId = subId
      segments.add(subId to System.currentTimeMillis())
      render()
    }
  }

  /** Milliseconds each sub had in this session, in the order they first appeared. */
  private fun subTotals(now: Long): LinkedHashMap<String, Long> {
    val totals = LinkedHashMap<String, Long>()
    for (i in segments.indices) {
      val (id, since) = segments[i]
      val until = segments.getOrNull(i + 1)?.second ?: now
      totals[id] = (totals[id] ?: 0L) + Math.max(0L, until - since)
    }
    return totals
  }

  private fun shortDuration(ms: Long): String {
    val minutes = Math.max(0L, ms) / 60000
    return if (minutes >= 60) "${minutes / 60}h ${String.format("%02d", minutes % 60)}m" else "${minutes}m"
  }

  /** Fills the chip row: the active sub shows emoji, name and its time this session; the others only their emoji. */
  private fun syncChips(bubble: Bubble, timer: Timer, now: Long) {
    if (timer.subs.isEmpty()) {
      bubble.chips.visibility = View.GONE
      return
    }
    if (bubble.chipViews.map { it.first } != timer.subs.map { it.id }) {
      bubble.chips.removeAllViews()
      bubble.chipViews.clear()
      for ((index, sub) in timer.subs.withIndex()) {
        val chip = TextView(this)
        chip.setSingleLine(true)
        chip.gravity = Gravity.CENTER
        chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        chip.setPadding(dp(10), 0, dp(10), 0)
        bubble.chips.addView(chip, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, dp(30)).also { if (index > 0) it.leftMargin = dp(6) })
        bubble.chipViews.add(sub.id to chip)
      }
    }
    val totals = subTotals(now)
    for ((id, chip) in bubble.chipViews) {
      val sub = timer.subs.first { it.id == id }
      val active = id == activeSubId
      val time = totals[id]?.takeIf { it >= 60000 }?.let { " " + shortDuration(it) } ?: ""
      val picture = sub.image?.let { subBitmap(it, dp(18)) }
      // An image icon is drawn at the start of the chip in place of the emoji.
      val mark = if (picture != null) "" else sub.emoji
      chip.text = if (active) "$mark ${sub.label}$time".trim() else (mark + time).trim()
      chip.setCompoundDrawablesRelative(picture, null, null, null)
      chip.compoundDrawablePadding = if (picture != null && chip.text.isNotEmpty()) dp(5) else 0
      chip.typeface = if (active) android.graphics.Typeface.DEFAULT_BOLD else android.graphics.Typeface.DEFAULT
      chip.setTextColor(if (active) sub.color else Color.parseColor("#AAAAAA"))
      val background = GradientDrawable()
      background.cornerRadius = dp(15).toFloat()
      background.setColor(if (active) (sub.color and 0x00FFFFFF) or 0x29000000 else Color.parseColor("#FF202320"))
      background.setStroke(dp(1), if (active) sub.color else Color.parseColor("#FF3A3A3A"))
      chip.background = background
    }
    bubble.chips.visibility = View.VISIBLE
  }

  /** The active sub's level ring/row (XP grows 1 per minute it is active), or just its emoji on a full ring. */
  private fun subRow(timer: Timer, now: Long): RowData? {
    val sub = timer.subs.firstOrNull { it.id == activeSubId } ?: return null
    val level = sub.level ?: return RowData(sub.emoji, sub.label, 1f, sub.color, false, sub.image)
    val xp = level.inLevel + (subTotals(now)[sub.id] ?: 0L) / 60000.0
    val share = ((xp % level.forLevel) / level.forLevel).toFloat()
    return RowData(sub.rank ?: sub.emoji, sub.label, share, sub.color, false, if (sub.rank != null) null else sub.image, if (sub.rank != null) sub.color else null)
  }

  /** True when the raw screen point lies inside the view. */
  private fun hit(view: View, x: Float, y: Float): Boolean {
    if (view.visibility != View.VISIBLE || !view.isShown) return false
    val location = IntArray(2)
    view.getLocationOnScreen(location)
    return x >= location[0] && x <= location[0] + view.width && y >= location[1] && y <= location[1] + view.height
  }

  /**
   * After leaving an app with subs: a toast for 6 s with the session's time per sub and a split bar.
   * Tapping CHANGE opens the behavior in Recupero to change or split the session. It slides down from the top of the
   * screen, and slides back up after 6 s or when swiped up.
   */
  private fun showLeaveToast(timer: Timer, now: Long) {
    removeToast(stop = false)
    if (!Settings.canDrawOverlays(this) || now - timer.start < 60000) return
    val totals = subTotals(now).filterValues { it > 0 }
    if (totals.isEmpty()) return
    val root = LinearLayout(this)
    root.orientation = LinearLayout.VERTICAL
    root.setPadding(dp(14), dp(10), dp(14), dp(12))
    val background = GradientDrawable()
    background.setColor(Color.parseColor("#F2151815"))
    background.cornerRadius = dp(16).toFloat()
    background.setStroke(dp(2), GREEN)
    root.background = background

    val top = LinearLayout(this)
    top.orientation = LinearLayout.HORIZONTAL
    top.gravity = Gravity.CENTER_VERTICAL
    root.addView(top)
    val icon = ImageView(this)
    // The tracked app's launcher icon (also stands in for a sub without an emoji below).
    val drawable = timer.appPackage?.let { appIcon(it, "toast") }
    if (drawable != null) {
      icon.setImageDrawable(drawable)
      top.addView(icon, LinearLayout.LayoutParams(dp(22), dp(22)).also { it.rightMargin = dp(8) })
    }
    val texts = LinearLayout(this)
    texts.orientation = LinearLayout.VERTICAL
    top.addView(texts, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
    val title = TextView(this)
    title.setSingleLine(true)
    title.setTextColor(Color.WHITE)
    title.typeface = android.graphics.Typeface.DEFAULT_BOLD
    title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
    title.text = "${timer.name} · ${shortDuration(now - timer.start)}"
    texts.addView(title)
    // One entry per sub: its emoji, or the tracked app's own icon when the sub has none (the data says "•").
    val detail = LinearLayout(this)
    detail.orientation = LinearLayout.HORIZONTAL
    detail.gravity = Gravity.CENTER_VERTICAL
    totals.entries.forEachIndexed { index, (id, ms) ->
      val sub = timer.subs.firstOrNull { it.id == id }
      if (index > 0) detail.addView(toastDetailText(" · "))
      val picture = sub?.image?.let { subBitmap(it, dp(14)) }
      val emoji = if (picture != null) null else sub?.emoji?.takeIf { it != "•" }
      val appDrawable = picture ?: if (emoji == null) timer.appPackage?.let { appIcon(it, "toast-sub-$index") } else null
      if (appDrawable != null) {
        val image = ImageView(this)
        image.setImageDrawable(appDrawable)
        detail.addView(image, LinearLayout.LayoutParams(dp(14), dp(14)).also { it.rightMargin = dp(4) })
      }
      detail.addView(toastDetailText("${emoji ?: ""} ${sub?.label ?: ""} ${shortDuration(ms)}".trim()))
    }
    texts.addView(detail)
    val change = TextView(this)
    change.text = "CHANGE"
    change.setTextColor(GREEN)
    change.typeface = android.graphics.Typeface.DEFAULT_BOLD
    change.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
    change.setPadding(dp(12), dp(10), dp(4), dp(10))
    top.addView(change, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    val bar = SplitBarView(this)
    bar.parts = totals.entries.map { (id, ms) -> (timer.subs.firstOrNull { it.id == id }?.color ?: GREEN) to ms.toFloat() }
    root.addView(bar, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(6)).also { it.topMargin = dp(9) })

    change.setOnClickListener {
      removeToast()
      val link = timer.link
      val intent = if (link != null) Intent(Intent.ACTION_VIEW, android.net.Uri.parse(link)).setPackage(packageName) else packageManager.getLaunchIntentForPackage(packageName)
      intent?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        intent?.let { startActivity(it) }
      } catch (error: Exception) {
        Log.w(TAG, "Could not open the behavior", error)
      }
    }
    val layout = WindowManager.LayoutParams(
      screenWidth() - dp(32),
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.TRANSLUCENT,
    )
    layout.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
    layout.y = -dp(200)
    try {
      windowManager?.addView(root, layout)
      toastView = root
      toastLayout = layout
      root.setOnTouchListener(toastSwipe(root, layout))
      root.post { animateToastY(TOAST_Y_DP.let { dp(it) }, null) }
      handler.postDelayed(hideToast, 6000)
    } catch (error: Exception) {
      Log.w(TAG, "leave toast refused", error)
    }
  }

  private val subBitmaps = mutableMapOf<String, Bitmap?>()

  /** A sub's image icon file as a drawable [size] px square, or null when it can't be read. */
  private fun subBitmap(path: String, size: Int): Drawable? {
    val bitmap = subBitmaps.getOrPut(path) { try { BitmapFactory.decodeFile(path) } catch (error: Exception) { null } } ?: return null
    return android.graphics.drawable.BitmapDrawable(resources, bitmap).also { it.setBounds(0, 0, size, size) }
  }

  private fun toastDetailText(text: String) = TextView(this).also {
    it.setSingleLine(true)
    it.setTextColor(Color.parseColor("#BBBBBB"))
    it.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
    it.text = text
  }

  /** Slides the toast to [y] (screen pixels from the top); [onEnd] runs when it arrives. */
  private fun animateToastY(y: Int, onEnd: (() -> Unit)?) {
    val view = toastView ?: return
    val layout = toastLayout ?: return
    toastAnim?.cancel()
    val animator = android.animation.ValueAnimator.ofInt(layout.y, y)
    animator.duration = 220
    animator.addUpdateListener {
      layout.y = it.animatedValue as Int
      try { windowManager?.updateViewLayout(view, layout) } catch (error: Exception) { it.cancel() }
    }
    animator.addListener(object : android.animation.AnimatorListenerAdapter() {
      private var cancelled = false
      override fun onAnimationCancel(animation: android.animation.Animator) { cancelled = true }
      override fun onAnimationEnd(animation: android.animation.Animator) { if (!cancelled) onEnd?.invoke() }
    })
    toastAnim = animator
    animator.start()
  }

  /** Slides the toast up off the screen, then removes it. */
  private fun dismissToast() {
    handler.removeCallbacks(hideToast)
    val view = toastView ?: return
    animateToastY(-(view.height + dp(40))) { removeToast() }
  }

  /** Swipe up to dismiss; a short drag springs back. Taps elsewhere do nothing (only CHANGE is a button). */
  private fun toastSwipe(view: View, layout: WindowManager.LayoutParams) = View.OnTouchListener { _, event ->
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        toastAnim?.cancel()
        handler.removeCallbacks(hideToast)
        toastDownY = event.rawY
        toastStartY = layout.y
        true
      }
      MotionEvent.ACTION_MOVE -> {
        val dy = Math.min(0f, event.rawY - toastDownY)
        layout.y = toastStartY + dy.toInt()
        try { windowManager?.updateViewLayout(view, layout) } catch (error: Exception) { Log.w(TAG, "move toast failed", error) }
        true
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        if (toastStartY - layout.y > dp(24)) {
          dismissToast()
        } else {
          animateToastY(dp(TOAST_Y_DP), null)
          handler.postDelayed(hideToast, 3000)
        }
        true
      }
      else -> false
    }
  }

  private var toastDownY = 0f
  private var toastStartY = 0

  private fun removeToast(stop: Boolean = true) {
    handler.removeCallbacks(hideToast)
    toastAnim?.cancel()
    toastAnim = null
    val view = toastView ?: return
    toastView = null
    try {
      windowManager?.removeView(view)
    } catch (error: Exception) {
      Log.w(TAG, "remove leave toast failed", error)
    }
    if (stop && timers.isEmpty()) stopSelf()
  }

  fun setVisible(visible: Boolean) {
    wantVisible = visible
    handler.post { render() }
  }

  private fun defaultShown(): Boolean = timers.any { it.tracksApp }

  /** The user's choice applied: not dismissed, and shown (by default only while a timer tracks another app). */
  private fun overlayShown(): Boolean = choice.shown(defaultShown())

  private fun refreshNotification() {
    if (timers.isEmpty()) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.notify(NOTIFICATION_ID, buildNotification())
  }

  private fun render() {
    val show = wantVisible && overlayShown() && timers.isNotEmpty() && Settings.canDrawOverlays(this)
    if (!show) {
      detach()
      return
    }
    val view = container ?: buildView().also { container = it }
    if (bubbles.size != timers.size) {
      view.removeAllViews()
      bubbles.clear()
      for (index in timers.indices) {
        val bubble = bubble()
        if (index > 0) (bubble.root.layoutParams as LinearLayout.LayoutParams).topMargin = dp(6)
        view.addView(bubble.root)
        bubbles.add(bubble)
      }
    }
    val now = System.currentTimeMillis()
    for (index in timers.indices) {
      val timer = timers[index]
      val bubble = bubbles[index]
      val elapsed = now - timer.start
      // The app being used (e.g. Shopee for a Shopping task) beats the emoji.
      val image = timer.appPackage?.let { appIcon(it) }
      val tabImage = timer.appPackage?.let { appIcon(it, "tab") }
      bubble.tabImage.setImageDrawable(tabImage)
      bubble.tabImage.visibility = if (tabImage != null) View.VISIBLE else View.GONE
      bubble.tabEmoji.text = timer.icon ?: timer.fill?.emoji ?: "⏱"
      bubble.tabEmoji.visibility = if (tabImage != null) View.GONE else View.VISIBLE
      bubble.iconImage.setImageDrawable(image)
      bubble.iconImage.visibility = if (image != null) View.VISIBLE else View.GONE
      bubble.iconEmoji.text = timer.icon ?: timer.fill?.emoji ?: "⏱"
      bubble.iconEmoji.visibility = if (image != null) View.GONE else View.VISIBLE
      syncChips(bubble, timer, now)
      val activeRow = if (timer.subs.isNotEmpty()) subRow(timer, now) else null
      // With subs the card shows the active sub's level (not a bare ring when it has no level); the tab always shows its ring.
      val data = if (timer.subs.isNotEmpty()) listOfNotNull(activeRow?.takeIf { timer.subs.firstOrNull { s -> s.id == activeSubId }?.level != null }) + rowData(timer, now, elapsed) else rowData(timer, now, elapsed)
      val tabData = if (activeRow != null) listOf(activeRow) + rowData(timer, now, elapsed) else data
      bubble.hasExtra = data.isNotEmpty()
      syncRows(bubble, data)
      for (i in bubble.tabRings.indices) {
        val ring = bubble.tabRings[i]
        val item = tabData.getOrNull(i)
        ring.visibility = if (item != null) View.VISIBLE else View.GONE
        if (item != null) {
          ring.share = item.share
          ring.color = item.color
          ring.emoji = item.emoji
          ring.setImage(item.image)
          ring.textColor = item.textColor ?: Color.WHITE
          ring.invalidate()
        }
      }
      val hidden = tabData.size - bubble.tabRings.size
      bubble.tabMore.visibility = if (hidden > 0) View.VISIBLE else View.GONE
      bubble.tabMore.text = "+$hidden"
      bubble.time.text = format(elapsed)
      // The item being worked on (a Shopping task) beats the behavior's name.
      bubble.name.text = timer.note ?: timer.name
    }
    applyModes()
    for (bubble in bubbles) fitBar(bubble)
    refreshNotification(now)
    if (!attached) {
      val layout = WindowManager.LayoutParams(
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.WRAP_CONTENT,
        WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        PixelFormat.TRANSLUCENT,
      )
      applyPlacement(layout)
      params = layout
      try {
        windowManager?.addView(view, layout)
        attached = true
      } catch (error: Exception) {
        Log.w(TAG, "overlay refused", error)
      }
    }
  }

  /** The rows to show: every need it fills (lowest first, full ones last), else the behavior's level progress. */
  private fun rowData(timer: Timer, now: Long, elapsedMs: Long): List<RowData> {
    val fills = timer.fills
    if (fills.isNotEmpty()) {
      return fills.map {
        val share = (levelNow(it, now) / 100.0).toFloat()
        RowData(it.emoji, it.label, share, GREEN, share >= 0.995f)
      }.sortedWith(compareBy<RowData>({ it.full }, { it.share }))
    }
    if (timer.level == null) return emptyList()
    val color = timer.levelColor ?: YELLOW
    // A rank-style letter takes the ring colour; an emoji is drawn as it is.
    return listOf(RowData(timer.levelIcon ?: "⭐", timer.levelLabel ?: "Level", ringShare(timer, now, elapsedMs), color, false, timer.levelImage, if (timer.levelColor != null) color else null))
  }

  /** Makes the card hold exactly one row per entry and fills them in. */
  private fun syncRows(bubble: Bubble, data: List<RowData>) {
    while (bubble.rows.size < data.size) {
      val row = needRow()
      bubble.extra.addView(row.row)
      bubble.rows.add(row)
    }
    while (bubble.rows.size > data.size) {
      val last = bubble.rows.removeAt(bubble.rows.size - 1)
      bubble.extra.removeView(last.row)
    }
    for (i in data.indices) {
      val item = data[i]
      val row = bubble.rows[i]
      row.emoji.text = item.emoji
      row.emoji.setTextSize(TypedValue.COMPLEX_UNIT_SP, fitSp(item.emoji, 15f))
      row.emoji.setTextColor(item.textColor ?: Color.WHITE)
      row.label.text = item.label
      row.bar.share = item.share
      row.bar.color = item.color
      row.bar.invalidate()
      row.percent.text = if (item.full) "✓" else "${Math.round(item.share * 100)}%"
      row.percent.setTextColor(item.color)
      row.row.alpha = if (item.full) 0.55f else 1f
    }
  }

  /** One need row: emoji, name, filling bar, %. */
  private fun needRow(): NeedRow {
    val row = LinearLayout(this)
    row.orientation = LinearLayout.HORIZONTAL
    row.gravity = Gravity.CENTER_VERTICAL
    row.layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
      .also { it.topMargin = dp(6) }

    val emoji = TextView(this)
    emoji.gravity = Gravity.CENTER
    emoji.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
    emoji.setSingleLine(true)
    row.addView(emoji, LinearLayout.LayoutParams(dp(24), LinearLayout.LayoutParams.WRAP_CONTENT))

    val label = TextView(this)
    label.setTextColor(Color.parseColor("#CFE9D7"))
    label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
    label.setSingleLine(true)
    label.ellipsize = android.text.TextUtils.TruncateAt.END
    label.maxWidth = dp(90)
    row.addView(label, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).also { it.leftMargin = dp(8) })

    val bar = BarView(this)
    row.addView(bar, LinearLayout.LayoutParams(dp(60), dp(7)).also {
      it.leftMargin = dp(7)
      it.rightMargin = dp(7)
    })

    val percent = TextView(this)
    percent.setTextColor(GREEN)
    percent.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
    percent.typeface = android.graphics.Typeface.DEFAULT_BOLD
    percent.fontFeatureSettings = "tnum"
    percent.setSingleLine(true)
    percent.minWidth = dp(32)
    percent.gravity = Gravity.END
    row.addView(percent, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT))
    return NeedRow(row, emoji, label, bar, percent)
  }

  /** Docked (and not peeking): only the slim tab shows. Otherwise the full card, rounded on the docked side only. */
  private fun applyModes() {
    val tabMode = docked != 0 && !peek
    for (bubble in bubbles) {
      bubble.top.visibility = if (tabMode) View.GONE else View.VISIBLE
      bubble.extra.visibility = if (!tabMode && bubble.hasExtra) View.VISIBLE else View.GONE
      if (tabMode) bubble.chips.visibility = View.GONE else if (bubble.chipViews.isNotEmpty()) bubble.chips.visibility = View.VISIBLE
      bubble.tab.visibility = if (tabMode) View.VISIBLE else View.GONE
      if (tabMode) bubble.root.setPadding(dp(5), dp(8), dp(5), dp(8)) else bubble.root.setPadding(dp(12), dp(8), dp(12), dp(9))
      bubble.root.background = cardBackground()
    }
  }

  /**
   * The card's green outline on a dark fill. Docked to a screen edge, the outline is left off on that side
   * (it would otherwise show as a vertical line touching the edge): a green shape with the dark fill on top,
   * inset by the stroke on every side except the edge.
   */
  private fun cardBackground(): Drawable {
    val stroke = dp(2)
    val big = dp(18).toFloat()
    val inner = big - stroke
    // top-left, top-right, bottom-right, bottom-left (x, y each)
    val outerRadii = when (docked) {
      -1 -> floatArrayOf(0f, 0f, big, big, big, big, 0f, 0f)
      1 -> floatArrayOf(big, big, 0f, 0f, 0f, 0f, big, big)
      else -> floatArrayOf(big, big, big, big, big, big, big, big)
    }
    val innerRadii = when (docked) {
      -1 -> floatArrayOf(0f, 0f, inner, inner, inner, inner, 0f, 0f)
      1 -> floatArrayOf(inner, inner, 0f, 0f, 0f, 0f, inner, inner)
      else -> floatArrayOf(inner, inner, inner, inner, inner, inner, inner, inner)
    }
    val outline = GradientDrawable()
    outline.setColor(GREEN)
    outline.cornerRadii = outerRadii
    val fill = GradientDrawable()
    fill.setColor(Color.parseColor("#EE151515"))
    fill.cornerRadii = innerRadii
    val layers = LayerDrawable(arrayOf(outline, fill))
    layers.setLayerInset(1, if (docked < 0) 0 else stroke, stroke, if (docked > 0) 0 else stroke, stroke)
    return layers
  }

  /** Puts the window where the saved state says: docked to an edge, centred at the top, or at posX. */
  private fun applyPlacement(layout: WindowManager.LayoutParams) {
    when {
      docked < 0 -> { layout.gravity = Gravity.TOP or Gravity.START; layout.x = 0 }
      docked > 0 -> { layout.gravity = Gravity.TOP or Gravity.END; layout.x = 0 }
      centered -> { layout.gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL; layout.x = 0 }
      else -> { layout.gravity = Gravity.TOP or Gravity.START; layout.x = posX }
    }
    layout.y = posY
  }

  /** The card is as wide as row 1 (name + gap + time). Row 2's bar takes whatever its icon, name and % leave. */
  private fun fitBar(bubble: Bubble) {
    if (bubble.extra.visibility != View.VISIBLE || bubble.rows.isEmpty()) return
    val unspecified = View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
    bubble.top.measure(unspecified, unspecified)
    // Same label width on every row so the bars line up.
    var labelWidth = 0
    for (row in bubble.rows) {
      row.label.minWidth = 0
      row.label.measure(unspecified, unspecified)
      labelWidth = Math.max(labelWidth, row.label.measuredWidth)
    }
    for (row in bubble.rows) {
      row.label.minWidth = labelWidth
      row.emoji.measure(unspecified, unspecified)
      row.percent.measure(unspecified, unspecified)
      val params = row.bar.layoutParams as LinearLayout.LayoutParams
      val used = row.emoji.measuredWidth + labelWidth + row.percent.measuredWidth +
        (row.label.layoutParams as LinearLayout.LayoutParams).leftMargin + params.leftMargin + params.rightMargin
      val width = Math.max(dp(36), bubble.top.measuredWidth - used)
      if (params.width != width) {
        params.width = width
        row.bar.layoutParams = params
      }
    }
  }

  private val appIcons = HashMap<String, Drawable?>()

  /** The launcher icon of an installed app, cached; null if it can't be found. */
  private fun appIcon(packageName: String, slot: String = ""): Drawable? =
    appIcons.getOrPut("$packageName#$slot") {
      try {
        packageManager.getApplicationIcon(packageName).constantState?.newDrawable()?.mutate()
      } catch (error: Exception) {
        null
      }
    }

  private fun levelNow(fill: Fill, now: Long): Double {
    if (fill.fullInMs <= 0) return 100.0
    val progress = Math.min(1.0, Math.max(0.0, (now - fill.at) / fill.fullInMs))
    return fill.level + (100.0 - fill.level) * progress
  }

  /** The need's level while it fills; without a need, progress through the behavior's current level. */
  private fun ringShare(timer: Timer, now: Long, elapsedMs: Long): Float {
    timer.fill?.let { return (levelNow(it, now) / 100.0).toFloat() }
    val level = timer.level ?: return 0f
    if (level.forLevel <= 0) return 0f
    val xp = level.inLevel + Math.max(0L, elapsedMs) / 60000.0
    return ((xp % level.forLevel) / level.forLevel).toFloat()
  }

  private fun notificationText(now: Long): String =
    timers.mapNotNull { timer ->
      timer.fills.takeIf { it.isNotEmpty() }?.joinToString("\n") { fill ->
        val left = Math.max(0.0, fill.fullInMs - (now - fill.at))
        val minutes = Math.round(left / 60000.0)
        "${fill.emoji} ${fill.label} ${Math.round(levelNow(fill, now))}%" +
          if (minutes > 0) " · full in ${minutes} min" else " · full"
      }
    }.joinToString("\n")

  private fun refreshNotification(now: Long) {
    val text = notificationText(now)
    if (text == lastNotificationText) return
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(NOTIFICATION_ID, buildNotification())
  }

  private fun buildView(): LinearLayout {
    val view = LinearLayout(this)
    view.orientation = LinearLayout.VERTICAL
    view.setOnTouchListener(DragListener())
    return view
  }

  private fun bubble(): Bubble {
    val root = LinearLayout(this)
    root.orientation = LinearLayout.VERTICAL
    root.setPadding(dp(12), dp(8), dp(12), dp(9))
    val background = GradientDrawable()
    background.setColor(Color.parseColor("#EE151515"))
    background.cornerRadius = dp(18).toFloat()
    background.setStroke(dp(2), GREEN)
    root.background = background
    root.layoutParams = LinearLayout.LayoutParams(
      LinearLayout.LayoutParams.WRAP_CONTENT,
      LinearLayout.LayoutParams.WRAP_CONTENT,
    )

    // Row 1: icon, name (shrinks, ends in an ellipsis), time (never shrinks or wraps).
    val top = LinearLayout(this)
    top.orientation = LinearLayout.HORIZONTAL
    top.gravity = Gravity.CENTER_VERTICAL
    root.addView(top)

    val iconBox = FrameLayout(this)
    top.addView(iconBox, LinearLayout.LayoutParams(dp(24), dp(24)))
    val iconImage = ImageView(this)
    iconImage.scaleType = ImageView.ScaleType.FIT_CENTER
    iconBox.addView(iconImage, FrameLayout.LayoutParams(dp(24), dp(24)))
    val iconEmoji = TextView(this)
    iconEmoji.gravity = Gravity.CENTER
    iconEmoji.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
    iconEmoji.setSingleLine(true)
    iconBox.addView(iconEmoji, FrameLayout.LayoutParams(dp(24), dp(24)))

    val name = TextView(this)
    name.setTextColor(Color.parseColor("#E8F5EC"))
    name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
    name.setSingleLine(true)
    name.ellipsize = android.text.TextUtils.TruncateAt.END
    name.maxWidth = dp(190)
    val nameParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
    nameParams.leftMargin = dp(8)
    top.addView(name, nameParams)

    val time = TextView(this)
    time.setTextColor(GREEN)
    time.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
    time.typeface = android.graphics.Typeface.DEFAULT_BOLD
    time.fontFeatureSettings = "tnum"
    time.setSingleLine(true)
    val timeParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT)
    timeParams.leftMargin = dp(14)
    top.addView(time, timeParams)

    // Under row 1: the sub chips (apps with sub-behaviors only).
    val chips = LinearLayout(this)
    chips.orientation = LinearLayout.HORIZONTAL
    chips.visibility = View.GONE
    root.addView(chips, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).also { it.topMargin = dp(8) })

    // Under row 1: one row per need (added as needed in syncRows).
    val extra = LinearLayout(this)
    extra.orientation = LinearLayout.VERTICAL
    root.addView(extra, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    // Docked tab: app icon over the need rings.
    val tab = LinearLayout(this)
    tab.orientation = LinearLayout.VERTICAL
    tab.gravity = Gravity.CENTER_HORIZONTAL
    tab.visibility = View.GONE
    root.addView(tab, LinearLayout.LayoutParams(dp(36), LinearLayout.LayoutParams.WRAP_CONTENT))
    val tabBox = FrameLayout(this)
    tab.addView(tabBox, LinearLayout.LayoutParams(dp(28), dp(28)))
    val tabImage = ImageView(this)
    tabImage.scaleType = ImageView.ScaleType.FIT_CENTER
    tabBox.addView(tabImage, FrameLayout.LayoutParams(dp(28), dp(28)))
    val tabEmoji = TextView(this)
    tabEmoji.gravity = Gravity.CENTER
    tabEmoji.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
    tabEmoji.setSingleLine(true)
    tabBox.addView(tabEmoji, FrameLayout.LayoutParams(dp(28), dp(28)))
    val tabRings = (0 until 3).map {
      val ring = RingView(this)
      tab.addView(ring, LinearLayout.LayoutParams(dp(30), dp(30)).also { params -> params.topMargin = dp(5) })
      ring
    }
    val tabMore = TextView(this)
    tabMore.setTextColor(GREEN)
    tabMore.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
    tabMore.typeface = android.graphics.Typeface.DEFAULT_BOLD
    tabMore.setSingleLine(true)
    tabMore.visibility = View.GONE
    tab.addView(tabMore, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    return Bubble(root, top, iconImage, iconEmoji, name, time, extra, tab, tabImage, tabEmoji, tabRings, tabMore, chips)
  }

  /** A progress ring (clockwise from the top) around an emoji; used by the docked tab. */
  private class RingView(context: Context) : View(context) {
    var share = 0f
    var color = GREEN
    var emoji = ""
    var textColor = Color.WHITE
    private var imagePath: String? = null
    private var image: Bitmap? = null

    /** The task's picture instead of the emoji; a missing or unreadable file falls back to the emoji. */
    fun setImage(path: String?) {
      if (path == imagePath) return
      imagePath = path
      image = path?.let { try { BitmapFactory.decodeFile(it) } catch (error: Exception) { null } }
    }
    private val imagePaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val density = context.resources.displayMetrics.density
    private val stroke = 3f * density
    private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = stroke
      this.color = Color.parseColor("#33FFFFFF")
    }
    private val arc = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = stroke
      strokeCap = Paint.Cap.ROUND
    }
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      textAlign = Paint.Align.CENTER
      textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, 13f, context.resources.displayMetrics)
    }
    private val bounds = RectF()

    override fun onDraw(canvas: Canvas) {
      super.onDraw(canvas)
      val inset = stroke / 2 + density
      bounds.set(inset, inset, width - inset, height - inset)
      canvas.drawOval(bounds, track)
      val sweep = 360f * share.coerceIn(0f, 1f)
      if (sweep > 0f) {
        arc.color = color
        canvas.drawArc(bounds, -90f, sweep, false, arc)
      }
      val picture = image
      if (picture != null) {
        val pad = inset + stroke + density
        val dest = RectF(pad, pad, width - pad, height - pad)
        val side = Math.min(picture.width, picture.height)
        val src = Rect((picture.width - side) / 2, (picture.height - side) / 2, (picture.width + side) / 2, (picture.height + side) / 2)
        val save = canvas.save()
        val clip = Path()
        clip.addOval(dest, Path.Direction.CW)
        canvas.clipPath(clip)
        canvas.drawBitmap(picture, src, dest, imagePaint)
        canvas.restoreToCount(save)
        return
      }
      text.color = textColor
      text.textSize = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, fitSp(emoji, 13f), resources.displayMetrics)
      val baseline = height / 2f - (text.descent() + text.ascent()) / 2f
      canvas.drawText(emoji, width / 2f, baseline, text)
    }
  }

  /** A rounded progress bar filling left to right. */
  private class BarView(context: Context) : View(context) {
    var share = 0f
    var color = GREEN
    private val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = Color.parseColor("#1FFFFFFF") }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()

    override fun onDraw(canvas: Canvas) {
      super.onDraw(canvas)
      val radius = height / 2f
      rect.set(0f, 0f, width.toFloat(), height.toFloat())
      canvas.drawRoundRect(rect, radius, radius, track)
      val filled = width * share.coerceIn(0f, 1f)
      if (filled > 0f) {
        fill.color = color
        rect.set(0f, 0f, Math.max(filled, height.toFloat()), height.toFloat())
        canvas.drawRoundRect(rect, radius, radius, fill)
      }
    }
  }

  /** A thin bar split into coloured parts by weight (the leave toast's time per sub). */
  private class SplitBarView(context: Context) : View(context) {
    var parts: List<Pair<Int, Float>> = emptyList()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()

    override fun onDraw(canvas: Canvas) {
      super.onDraw(canvas)
      val total = parts.sumOf { it.second.toDouble() }.toFloat()
      if (total <= 0f) return
      val gap = if (parts.size > 1) 2f * resources.displayMetrics.density else 0f
      val usable = width - gap * (parts.size - 1)
      var x = 0f
      val radius = height / 2f
      for ((color, weight) in parts) {
        val w = usable * weight / total
        paint.color = color
        rect.set(x, 0f, x + Math.max(w, 1f), height.toFloat())
        canvas.drawRoundRect(rect, radius, radius, paint)
        x += w + gap
      }
    }
  }

  private inner class DragListener : View.OnTouchListener {
    private var downX = 0f
    private var downY = 0f
    private var startX = 0
    private var startY = 0
    private var moved = false
    private var wasDocked = 0
    private var wasCentered = true
    private var wasX = 0
    private var wasY = 0
    private val location = IntArray(2)

    override fun onTouch(view: View, event: MotionEvent): Boolean {
      val layout = params ?: return false
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          slideAnim?.cancel()
          downX = event.rawX
          downY = event.rawY
          moved = false
          wasDocked = docked
          wasCentered = centered
          wasX = posX
          wasY = posY
          // Drag in plain screen coordinates whatever the window was anchored to.
          view.getLocationOnScreen(location)
          layout.gravity = Gravity.TOP or Gravity.START
          layout.x = location[0]
          startX = layout.x
          startY = layout.y
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = (event.rawX - downX).toInt()
          val dy = (event.rawY - downY).toInt()
          if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) moved = true
          if (moved) {
            showCloseTarget()
            val x = startX + dx
            val y = startY + dy
            if (docked != 0 && awayFromEdge(x, view.width)) {
              // Pulled off the edge: open up as the full card now instead of waiting for the drop. The card keeps
              // its left side where the tab's was, so it stays under the finger; pulled from the right edge, the
              // rest of it slides out from that edge as the finger moves on.
              docked = 0
              peek = false
              handler.removeCallbacks(unpeek)
              applyModes()
              for (bubble in bubbles) fitBar(bubble)
            }
            val over = overCloseTarget(x, y, view.width, view.height)
            setCloseTargetActive(over)
            // Over the Dismiss pill it shrinks a little but keeps following the finger.
            view.scaleX = if (over) 0.62f else 1f
            view.scaleY = if (over) 0.62f else 1f
            layout.x = x
            layout.y = y
            windowManager?.updateViewLayout(view, layout)
          }
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          val dropped = moved && overCloseTarget(layout.x, layout.y, view.width, view.height)
          hideCloseTarget()
          view.scaleX = 1f
          view.scaleY = 1f
          if (dropped) {
            // Dropped on Dismiss: hidden, also after restarts, until the user shows it again. It comes back where it was.
            docked = wasDocked
            centered = wasCentered
            posX = wasX
            posY = wasY
            applyModes()
            applyPlacement(layout)
            choice.dismiss()
            saveChoice()
            handler.post {
              render()
              refreshNotification()
            }
          } else if (moved) {
            settle(view, layout)
          } else {
            applyPlacement(layout)
            windowManager?.updateViewLayout(view, layout)
            if (event.action == MotionEvent.ACTION_UP) onTap(view, layout, event.rawX, event.rawY)
          }
        }
      }
      return true
    }
  }

  /** The card sliding back on screen after a drop. */
  private var slideAnim: android.animation.ValueAnimator? = null

  /** Further than the 48 dp docking zone from both screen edges. */
  private fun awayFromEdge(x: Int, width: Int): Boolean = x > dp(48) && x + width < screenWidth() - dp(48)

  /** After a drag: dock to an edge when released within 48 dp of it, otherwise stay free where it was dropped. */
  private fun settle(view: View, layout: WindowManager.LayoutParams) {
    val width = screenWidth()
    val w = view.width
    handler.removeCallbacks(unpeek)
    peek = false
    posY = layout.y.coerceIn(0, Math.max(0, screenHeight() - view.height))
    when {
      layout.x <= dp(48) -> docked = -1
      layout.x + w >= width - dp(48) -> docked = 1
      else -> {
        docked = 0
        centered = false
        posX = layout.x.coerceIn(0, Math.max(0, width - w))
      }
    }
    applyPlacement(layout)
    applyModes()
    windowManager?.updateViewLayout(view, layout)
    getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putBoolean("centered", centered).putInt("docked", docked).putInt("posX", posX).putInt("posY", posY)
      .apply()
    if (docked == 0) {
      // The card is wider than the tab was: slide it back on screen once it has been laid out.
      view.post {
        val fixed = layout.x.coerceIn(0, Math.max(0, screenWidth() - view.width))
        if (fixed != layout.x) {
          posX = fixed
          getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt("posX", posX).apply()
          slideAnim?.cancel()
          val animator = android.animation.ValueAnimator.ofInt(layout.x, fixed)
          slideAnim = animator
          animator.duration = 180
          animator.addUpdateListener {
            layout.x = it.animatedValue as Int
            try { windowManager?.updateViewLayout(view, layout) } catch (error: Exception) { it.cancel() }
          }
          animator.start()
        }
      }
    }
  }

  /** Tap on a docked tab peeks the full card for 4 s; tap on the card (or when free) opens Recupero. */
  private fun onTap(view: View, layout: WindowManager.LayoutParams, x: Float, y: Float) {
    // A sub chip (card) or the sub ring (tab) switches where the app's time goes instead of opening Recupero.
    for ((index, bubble) in bubbles.withIndex()) {
      val timer = timers.getOrNull(index) ?: continue
      if (timer.subs.isEmpty()) continue
      bubble.chipViews.firstOrNull { hit(it.second, x, y) }?.let {
        selectSub(timer, it.first)
        return
      }
      if (docked != 0 && !peek && hit(bubble.tabRings[0], x, y)) {
        val ids = timer.subs.map { it.id }
        selectSub(timer, ids[(ids.indexOf(activeSubId) + 1) % ids.size])
        return
      }
    }
    if (docked != 0 && !peek) {
      peek = true
      handler.removeCallbacks(unpeek)
      handler.postDelayed(unpeek, 4000)
      applyModes()
      return
    }
    handler.removeCallbacks(unpeek)
    peek = false
    applyModes()
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      startActivity(it)
    }
  }

  private var closeView: TextView? = null
  /** The Dismiss pill's window: padded so the pill can grow while active without its round ends being cut off. */
  private var closeFrame: FrameLayout? = null
  private var closeShown = false

  private fun screenWidth(): Int = resources.displayMetrics.widthPixels
  private fun screenHeight(): Int = resources.displayMetrics.heightPixels
  /** The Dismiss pill sits at the bottom centre; this is its centre line. */
  private fun closeCenterY(): Int = screenHeight() - dp(84) - dp(24)

  /** True when the dragged card's centre is within reach of the Dismiss pill. */
  private fun overCloseTarget(x: Int, y: Int, width: Int, height: Int): Boolean {
    val dx = (x + width / 2 - screenWidth() / 2).toDouble()
    val dy = (y + height / 2 - closeCenterY()).toDouble()
    return Math.hypot(dx, dy) < dp(110)
  }

  private fun showCloseTarget() {
    if (closeShown) return
    val view = closeView ?: TextView(this).also {
      it.text = "✕  Dismiss"
      it.gravity = Gravity.CENTER
      it.setTextColor(Color.WHITE)
      it.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
      it.setSingleLine(true)
      it.setPadding(dp(24), dp(12), dp(24), dp(12))
      closeView = it
    }
    val frame = closeFrame ?: FrameLayout(this).also {
      it.setPadding(dp(16), dp(8), dp(16), dp(8))
      it.clipChildren = false
      it.clipToPadding = false
      it.addView(view, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT))
      closeFrame = it
    }
    setCloseTargetActive(false)
    val layout = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
        WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.TRANSLUCENT,
    )
    layout.gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
    layout.y = dp(84) - dp(24) - dp(8)
    try {
      windowManager?.addView(frame, layout)
      closeShown = true
    } catch (error: Exception) {
      Log.w(TAG, "dismiss target refused", error)
    }
  }

  private fun setCloseTargetActive(active: Boolean) {
    val view = closeView ?: return
    val background = GradientDrawable()
    background.cornerRadius = dp(30).toFloat()
    background.setColor(if (active) Color.parseColor("#F0E0335A") else Color.parseColor("#E6444444"))
    view.background = background
    view.scaleX = if (active) 1.12f else 1f
    view.scaleY = if (active) 1.12f else 1f
  }

  private fun hideCloseTarget() {
    val view = closeFrame
    if (view != null && closeShown) {
      try {
        windowManager?.removeView(view)
      } catch (error: Exception) {
        Log.w(TAG, "remove dismiss target failed", error)
      }
    }
    closeShown = false
  }

  private fun detach() {
    val view = container ?: return
    if (attached) {
      try {
        windowManager?.removeView(view)
      } catch (error: Exception) {
        Log.w(TAG, "remove overlay failed", error)
      }
      attached = false
    }
  }

  private fun buildNotification(): Notification {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_ID, "Timer overlay", NotificationManager.IMPORTANCE_MIN),
      )
    }
    val showIntent = android.app.PendingIntent.getService(
      this,
      1,
      Intent(this, TimerOverlayService::class.java).setAction(ACTION_TOGGLE),
      android.app.PendingIntent.FLAG_IMMUTABLE,
    )
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    val pending = launch?.let {
      android.app.PendingIntent.getActivity(this, 0, it, android.app.PendingIntent.FLAG_IMMUTABLE)
    }
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    val now = System.currentTimeMillis()
    val needs = notificationText(now)
    lastNotificationText = needs
    val title = "⏱ " + timers.joinToString(", ") { it.note ?: it.name }
    builder
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(if (needs.isEmpty()) "Timer running" else needs.lines().first())
      .setWhen(timers.first().start)
      .setUsesChronometer(true)
      .setOnlyAlertOnce(true)
      .setOngoing(true)
      .addAction(Notification.Action.Builder(null, if (overlayShown()) "Hide overlay" else "Show overlay", showIntent).build())
    if (needs.isNotEmpty()) builder.setStyle(Notification.BigTextStyle().bigText(needs))
    return builder
      .setContentIntent(pending)
      .build()
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    handler.removeCallbacks(unpeek)
    handler.removeCallbacks(hideToast)
    toastView?.let { try { windowManager?.removeView(it) } catch (error: Exception) { Log.w(TAG, "remove leave toast failed", error) } }
    toastView = null
    hideCloseTarget()
    detach()
    container = null
    bubbles.clear()
    if (instance === this) instance = null
    super.onDestroy()
  }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()

  private fun format(ms: Long): String {
    val total = Math.max(0L, ms) / 1000
    val h = total / 3600
    val m = (total % 3600) / 60
    val s = total % 60
    return if (h > 0) String.format("%d:%02d:%02d", h, m, s) else String.format("%02d:%02d", m, s)
  }

  private fun parse(json: String): List<Timer> {
    val array = JSONArray(json)
    return (0 until array.length()).map {
      val item = array.getJSONObject(it)
      fun fillOf(it: JSONObject) =
        Fill(it.getString("emoji"), it.getString("label"), it.getDouble("level"), it.getDouble("fullInMs"), it.getLong("at"))
      // Every need the behavior fills ("needs"); older JS only sends the first as "need".
      val needs = item.optJSONArray("needs")
      val fills = if (needs != null && needs.length() > 0) {
        (0 until needs.length()).map { index -> fillOf(needs.getJSONObject(index)) }
      } else {
        listOfNotNull(item.optJSONObject("need")?.let { fillOf(it) })
      }
      val fill = fills.firstOrNull()
      val level = item.optJSONObject("level")?.let { Level(it.optDouble("inLevel", 0.0), it.optDouble("forLevel", 0.0)) }
      val icon = item.optString("icon", "").ifEmpty { null }
      val note = item.optString("note", "").ifEmpty { null }
      // "ring" says what the level ring/row shows: text (emoji or rank letter), image file, colour, row label.
      val ring = item.optJSONObject("ring")
      val levelIcon = ring?.optString("text", "")?.ifEmpty { null }
      val levelImage = ring?.optString("image", "")?.ifEmpty { null }
      val levelLabel = ring?.optString("label", "")?.ifEmpty { null }
      val levelColor = ring?.optString("color", "")?.ifEmpty { null }?.let { c -> try { Color.parseColor(c) } catch (error: Exception) { null } }
      Timer(item.getString("name"), item.getLong("start"), fill, icon, level, note, item.optBoolean("tracksApp", false), item.optString("appPackage", "").ifEmpty { null }, fills.drop(1), levelIcon, levelImage, levelColor, levelLabel)
    }
  }

  companion object {
    /** Where the leave toast rests, in dp from the top of the screen (just under the status bar). */
    const val TOAST_Y_DP = 8

    /** Text size that keeps a short label (a rank like "SSS+") inside its circle or slot; one emoji keeps `base`. */
    fun fitSp(text: String, base: Float): Float = when {
      !text.all { it.code < 128 } || text.length <= 2 -> base
      text.length == 3 -> base * 0.8f
      else -> base * 0.65f
    }
    private val GREEN = Color.parseColor("#4ADE80")
    private val YELLOW = Color.parseColor("#FACC15")
    const val EXTRA_TIMERS = "timers"
    const val EXTRA_VISIBLE = "visible"
    const val ACTION_APP_ENTER = "expo.modules.appusage.APP_OVERLAY_ENTER"
    const val ACTION_APP_LEAVE = "expo.modules.appusage.APP_OVERLAY_LEAVE"
    const val EXTRA_APP_PACKAGE = "app_package"
    const val EXTRA_APP_JSON = "app_json"
    const val EXTRA_APP_START = "app_start"
    const val ACTION_TOGGLE = "expo.modules.appusage.TOGGLE_TIMER_OVERLAY"
    private const val CHANNEL_ID = "recupero-timer-overlay"
    private const val NOTIFICATION_ID = 7421
    private const val TAG = "TimerOverlay"
    internal const val PREFS = "timer-overlay"
    @Volatile var instance: TimerOverlayService? = null
  }
}
