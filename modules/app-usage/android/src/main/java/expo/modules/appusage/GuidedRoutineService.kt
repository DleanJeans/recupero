package expo.modules.appusage

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.telecom.TelecomManager
import android.util.Log
import android.view.KeyEvent
import java.text.DateFormat
import java.util.Date

/**
 * Runs a guided routine (e.g. Quick nap) while Recupero is closed:
 * - brings you back from the guarded apps and Firefox sites (fed by [SiteTrackingService]),
 * - counts down, by default only while the screen is off, and rings,
 * - leaves the result in [GuidedRunStore] for JS to log.
 */
class GuidedRoutineService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private lateinit var store: GuidedRunStore
  private lateinit var overlay: GuidedOverlay
  private var config: GuidedConfig? = null

  var ringing = false
    private set
  /** The dim clock is up: the screen is on, but counts as off. */
  var dimming = false
    private set
  private var player: MediaPlayer? = null
  private var wakeLock: PowerManager.WakeLock? = null

  /** The app in front and the Firefox site, as far as the accessibility service told. */
  private var foreground = ""
  private var host = ""
  private var stayUntil = 0L
  private var broughtBackAt = 0L
  private var homePackages = emptySet<String>()

  private val screenReceiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      if (intent.action == Intent.ACTION_SCREEN_OFF) onScreenOff() else onScreenOn()
    }
  }

  private val tick = object : Runnable {
    override fun run() {
      updatePill()
      if (isScreenOn() && config != null) handler.postDelayed(this, 1000)
    }
  }

  private val recheck = Runnable {
    stayUntil = 0L
    checkForeground()
  }

  private val silence = Runnable { silenceAlarm() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    instance = this
    store = GuidedRunStore(this)
    overlay = GuidedOverlay(this)
    homePackages = packageManager
      .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_ALL)
      .map { it.activityInfo.packageName }
      .toSet()
    registerReceiver(
      screenReceiver,
      IntentFilter().apply {
        addAction(Intent.ACTION_SCREEN_OFF)
        addAction(Intent.ACTION_SCREEN_ON)
      },
    )
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    stopSound()
    overlay.removeAll()
    unregisterReceiver(screenReceiver)
    if (instance === this) instance = null
    SiteTrackingService.refreshPackageFilter()
    super.onDestroy()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val action = intent?.action
    val json = intent?.getStringExtra(EXTRA_CONFIG)
    if (action == ACTION_START && json != null) {
      GuidedConfig.parse(json)?.let { begin(json, it) }
    }
    if (config == null) restore()
    if (!enterForeground()) return START_NOT_STICKY
    if (config == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    when (action) {
      ACTION_STOP -> end("ended")
      ACTION_UP -> end("done")
      ACTION_SNOOZE -> snooze()
      ACTION_RING -> ring()
      ACTION_EXTEND -> extend(intent.getIntExtra(EXTRA_MINUTES, 5))
    }
    return START_STICKY
  }

  // ── Starting and ending ──

  private fun begin(json: String, next: GuidedConfig) {
    val now = System.currentTimeMillis()
    stopSound()
    closeDim()
    overlay.removeAll()
    cancelAlarms()
    store.begin(json, now)
    config = next
    stayUntil = 0L
    host = ""
    // With Accessibility on, Recupero is in front now; without it nothing is ever told, so the pill just stays up.
    foreground = if (SiteTrackingService.isEnabled(this)) packageName else ""
    AppOpenWatcher.resetForeground()
    SiteTrackingService.refreshPackageFilter()
    scheduleStartAlarms()
    openApp()
    if (next.pressPlay && next.appPackage.isNotEmpty()) handler.postDelayed({ pressPlay() }, 2000)
    handler.removeCallbacks(tick)
    handler.post(tick)
    if (!isScreenOn()) onScreenOff()
  }

  /** After the service was restarted: pick the run up again. */
  private fun restore() {
    if (!store.running) return
    val restored = GuidedConfig.parse(store.configJson) ?: return
    config = restored
    if (System.currentTimeMillis() - store.startedAt > MAX_RUN_MS) {
      store.finish("ended", System.currentTimeMillis())
      config = null
      return
    }
    scheduleStartAlarms()
    val snoozed = store.snoozeUntil
    if (snoozed > 0) setAlarm(REQUEST_RING, snoozed)
    else if (restored.screenOffOnly && store.offStartAt > 0 && store.targetMs > 0) {
      setAlarm(REQUEST_RING, store.offStartAt + store.targetMs)
    }
    SiteTrackingService.refreshPackageFilter()
    handler.post(tick)
  }

  /** The alarms that don't depend on the screen. */
  private fun scheduleStartAlarms() {
    val current = config ?: return
    if (current.wakeMinutes <= 0 || store.snoozeUntil > 0) return
    if (!current.screenOffOnly) setAlarm(REQUEST_RING, store.startedAt + store.targetMs)
    else if (current.capMinutes > 0) setAlarm(REQUEST_CAP, store.startedAt + current.capMinutes * 60_000L + store.extraMs)
  }

  private fun end(outcome: String) {
    if (config == null) return
    closeStretch(System.currentTimeMillis())
    store.finish(outcome, System.currentTimeMillis())
    config = null
    ringing = false
    cancelAlarms()
    stopSound()
    GuidedAlarmActivity.current?.finish()
    closeDim()
    overlay.removeAll()
    handler.removeCallbacksAndMessages(null)
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(ALARM_NOTIFICATION_ID)
    // Back to Recupero, which logs the run and shows what happened
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      startActivity(it)
    }
    @Suppress("DEPRECATION")
    stopForeground(true)
    stopSelf()
  }

  private fun extend(minutes: Int) {
    val current = config ?: return
    if (current.wakeMinutes <= 0) return
    store.extraMs += minutes * 60_000L
    cancelAlarms()
    if (store.snoozeUntil > 0) {
      store.snoozeUntil += minutes * 60_000L
      setAlarm(REQUEST_RING, store.snoozeUntil)
    } else {
      scheduleStartAlarms()
      if (current.screenOffOnly && store.offStartAt > 0) setAlarm(REQUEST_RING, store.offStartAt + store.targetMs)
    }
    updatePill()
  }

  // ── Screen off countdown ──

  private fun isScreenOn(): Boolean = (getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive

  /** Notes the screen-off stretch so far as the longest, if it is. */
  private fun closeStretch(now: Long) {
    val start = store.offStartAt
    if (start == 0L) return
    if (now - start > store.longestOffMs) {
      store.longestOffMs = now - start
      store.longestStartAt = start
    }
    store.lastOffStartAt = start
    store.offStartAt = 0L
  }

  private fun onScreenOff() {
    if (config == null) return
    overlay.dismissCard()
    overlay.dismissNote()
    handler.removeCallbacks(tick)
    if (!ringing) startStretch()
  }

  private fun onScreenOn() {
    if (config == null) return
    handler.removeCallbacks(tick)
    if (ringing) return
    // The power button was used over the dim clock: this is the screen coming back
    closeDim()
    endStretch()
  }

  /** The screen went off, or the dim clock came up. */
  private fun startStretch() {
    val current = config ?: return
    if (store.offStartAt > 0) return
    val now = System.currentTimeMillis()
    // A glance at the screen doesn't start the count again
    val glance = store.lastOffStartAt > 0 && now - store.lastOnAt < GLANCE_MS
    store.offStartAt = if (glance) store.lastOffStartAt else now
    if (current.screenOffOnly && current.wakeMinutes > 0 && store.snoozeUntil == 0L) {
      setAlarm(REQUEST_RING, store.offStartAt + store.targetMs)
    }
  }

  /** The phone is being looked at again: a screen-off count starts over. */
  private fun endStretch() {
    val current = config ?: return
    val now = System.currentTimeMillis()
    val start = store.offStartAt
    if (start > 0) {
      closeStretch(now)
      store.lastOnAt = now
      if (current.wakeMinutes <= 0 && now - start >= SLEPT_MS) {
        end("done")
        return
      }
      if (current.screenOffOnly && current.wakeMinutes > 0 && store.snoozeUntil == 0L) {
        cancelAlarm(REQUEST_RING)
        val target = store.targetMs
        val from = Math.max(0L, target - (now - start))
        // After the dim clock the pill only returns once the app behind it is back in front
        handler.postDelayed({
          updatePill()
          overlay.animateRefill(from, target) { pillLabel(current, it) }
          handler.postDelayed(tick, 1500)
        }, 400)
        return
      }
    }
    handler.post(tick)
  }

  // ── Dim clock ──

  private fun enterDim() {
    if (config == null || ringing || dimming) return
    dimming = true
    handler.removeCallbacks(tick)
    overlay.removeAll()
    startStretch()
    try {
      startActivity(Intent(this, GuidedDimActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (error: Exception) {
      Log.w(TAG, "Could not show the dim clock", error)
      leaveDim()
    }
  }

  /** Tapped, or left for another app. */
  fun leaveDim() {
    if (!dimming) return
    closeDim()
    endStretch()
  }

  private fun closeDim() {
    dimming = false
    GuidedDimActivity.current?.finish()
  }

  /** What the dim clock shows: the time left, or the time of day when there is no alarm. */
  fun dimLabel(): String {
    val current = config ?: return ""
    val now = System.currentTimeMillis()
    if (current.wakeMinutes <= 0) return DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(now))
    val ms = when {
      store.snoozeUntil > 0 -> store.snoozeUntil - now
      store.offStartAt > 0 -> store.targetMs - (now - store.offStartAt)
      else -> store.targetMs
    }
    return GuidedViews.clock(ms)
  }

  // ── Floating countdown ──

  private fun pillLabel(current: GuidedConfig, ms: Long): String {
    val prefix = if (current.emoji.isEmpty()) "" else "${current.emoji} "
    return when {
      current.wakeMinutes <= 0 -> "$prefix${current.name} · no alarm"
      current.screenOffOnly && store.snoozeUntil == 0L -> "${prefix}Screen off to start ${GuidedViews.clock(ms)}"
      else -> "${prefix}Alarm in ${GuidedViews.clock(ms)}"
    }
  }

  private fun updatePill() {
    val current = config ?: return
    if (ringing || dimming || foreground == packageName || overlay.cardFor != null) {
      overlay.hidePill()
      return
    }
    val ms = when {
      store.snoozeUntil > 0 -> store.snoozeUntil - System.currentTimeMillis()
      current.screenOffOnly -> store.targetMs
      else -> store.startedAt + store.targetMs - System.currentTimeMillis()
    }
    val actions = mutableListOf<Pair<String, () -> Unit>>()
    if (current.wakeMinutes > 0) actions.add("+5 min" to { extend(5) })
    actions.add("End" to { end("ended") })
    val dim: Pair<String, () -> Unit>? = if (current.dim) "Dim clock" to { enterDim() } else null
    overlay.showPill(pillLabel(current, ms), dim, actions)
  }

  // ── Bringing you back ──

  val guarding: Boolean get() = config?.guards == true

  /** Called by [AppOpenWatcher] on every change of the app in front. */
  fun onForeground(next: String) {
    foreground = next
    val shown = overlay.cardFor
    if (shown != null && next != shown) {
      // A site's card stays while its browser is in front
      val sameBrowser = config?.guardSites?.contains(shown) == true && next in SiteTrackingService.FIREFOX_PACKAGES
      if (!sameBrowser) overlay.dismissCard()
    }
    checkForeground()
    updatePill()
  }

  /** Called by [SiteTrackingService] with the site Firefox shows ('' for none). */
  fun onSite(next: String) {
    host = next
    checkForeground()
  }

  private fun guardedSite(): String? {
    val current = config ?: return null
    if (foreground !in SiteTrackingService.FIREFOX_PACKAGES) return null
    return current.guardSites.firstOrNull { host == it || host.endsWith(".$it") }
  }

  private fun isGuardedApp(current: GuidedConfig, app: String): Boolean {
    if (app.isEmpty() || app == packageName || app == current.appPackage) return false
    if (!current.guardAll) return app in current.guardApps
    if (app in homePackages || app == "com.android.settings") return false
    val dialer = (getSystemService(Context.TELECOM_SERVICE) as? TelecomManager)?.defaultDialerPackage
    // Anything without a launcher icon is a system sheet or dialog, not an app to leave
    return app != dialer && packageManager.getLaunchIntentForPackage(app) != null
  }

  private fun checkForeground() {
    val current = config ?: return
    if (ringing || dimming || System.currentTimeMillis() < stayUntil || !isScreenOn()) return
    val site = guardedSite()
    val app = if (isGuardedApp(current, foreground)) foreground else null
    val target = app ?: site ?: return
    if (overlay.cardFor == target) return
    // The app being left can report once more before it is gone
    if (System.currentTimeMillis() - broughtBackAt < 1500) return
    broughtBackAt = System.currentTimeMillis()
    val label = if (app != null) current.guardApps[app]?.ifEmpty { null } ?: appLabel(app) else target
    store.broughtBack += 1

    if (current.style == "straight") {
      goBack()
      overlay.showNote("Brought you back from $label.") { end("ended") }
      return
    }
    val countdown = current.style == "countdown"
    val home = current.appPackage.isEmpty()
    val title = if (home) "Not now" else if (countdown) "Going back to ${current.appLabel}" else "Back to ${current.appLabel}?"
    val waiting = if (current.screenOffOnly && current.wakeMinutes > 0) " The countdown hasn't started." else ""
    overlay.hidePill()
    overlay.showCard(
      target,
      title,
      "$label can wait.$waiting",
      current.note,
      if (countdown) 4 else 0,
      if (countdown) "Go now" else "Go back",
      onBack = {
        overlay.dismissCard()
        goBack()
      },
      onStay = {
        overlay.dismissCard()
        stayUntil = System.currentTimeMillis() + STAY_MS
        handler.removeCallbacks(recheck)
        handler.postDelayed(recheck, STAY_MS)
        updatePill()
      },
      onEnd = { end("ended") },
    )
  }

  private fun appLabel(app: String): String = try {
    packageManager.getApplicationLabel(packageManager.getApplicationInfo(app, 0)).toString()
  } catch (_: PackageManager.NameNotFoundException) {
    app
  }

  /** To the routine's app, or the home screen when it has none. */
  private fun goBack() {
    // The site left behind shouldn't count again until Firefox reports it anew
    host = ""
    if (!openApp()) {
      startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }

  private fun openApp(): Boolean {
    val app = config?.appPackage.orEmpty()
    if (app.isEmpty()) return false
    val intent = packageManager.getLaunchIntentForPackage(app) ?: return false
    startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    return true
  }

  // ── Media ──

  private fun mediaKey(code: Int) {
    val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
    audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
  }

  /** Starts playback in the routine's app: through its media session when Notification access allows, else a play key. */
  private fun pressPlay() {
    val app = config?.appPackage.orEmpty()
    if (app.isEmpty()) return
    if (MediaWatchService.isEnabled(this)) {
      try {
        val sessions = getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
        val controller = sessions
          .getActiveSessions(ComponentName(this, MediaWatchService::class.java))
          .firstOrNull { it.packageName == app }
        if (controller != null) {
          if (controller.playbackState?.state != PlaybackState.STATE_PLAYING) controller.transportControls.play()
          return
        }
      } catch (error: SecurityException) {
        Log.w(TAG, "No access to media sessions", error)
      }
    }
    if (!(getSystemService(Context.AUDIO_SERVICE) as AudioManager).isMusicActive) mediaKey(KeyEvent.KEYCODE_MEDIA_PLAY)
  }

  // ── Alarm ──

  fun alarmMessage(): String {
    val current = config ?: return ""
    val done = if (current.screenOffOnly && store.longestOffMs >= current.wakeMinutes * 60_000L) {
      "${current.wakeMinutes} minutes with the screen off, done."
    } else {
      "${current.name} is over."
    }
    return if (current.pauseMedia) "$done The audio is paused." else done
  }

  private fun alarmIntent(request: Int): PendingIntent {
    val intent = Intent(this, GuidedRoutineService::class.java).setAction(ACTION_RING)
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      PendingIntent.getForegroundService(this, request, intent, flags)
    } else {
      PendingIntent.getService(this, request, intent, flags)
    }
  }

  private fun setAlarm(request: Int, at: Long) {
    val alarms = getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pending = alarmIntent(request)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarms.canScheduleExactAlarms()) {
      alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
      return
    }
    // An alarm clock rings on time even in deep sleep
    val show = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE)
    }
    alarms.setAlarmClock(AlarmManager.AlarmClockInfo(at, show), pending)
  }

  private fun cancelAlarm(request: Int) {
    (getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(alarmIntent(request))
  }

  private fun cancelAlarms() {
    cancelAlarm(REQUEST_RING)
    cancelAlarm(REQUEST_CAP)
  }

  private fun ring() {
    val current = config ?: return
    if (ringing || current.wakeMinutes <= 0) return
    // The stretch up to now counts; the screen coming on for the alarm doesn't reset anything
    closeStretch(System.currentTimeMillis())
    store.snoozeUntil = 0L
    cancelAlarms()
    ringing = true
    stayUntil = 0L
    handler.removeCallbacks(tick)
    closeDim()
    overlay.removeAll()
    if (current.pauseMedia) mediaKey(KeyEvent.KEYCODE_MEDIA_PAUSE)
    wakeLock = (getSystemService(Context.POWER_SERVICE) as PowerManager)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "recupero:guided-alarm")
      .apply { acquire(RING_MS) }
    startSound()
    showAlarmScreen(current)
    handler.postDelayed(silence, RING_MS)
  }

  private fun showAlarmScreen(current: GuidedConfig) {
    val screen = Intent(this, GuidedAlarmActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    // The full-screen notification covers phones that refuse the direct start
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(ALARM_CHANNEL_ID, "Guided routine alarm", NotificationManager.IMPORTANCE_HIGH).apply {
          setSound(null, null)
        },
      )
    }
    val pending = PendingIntent.getActivity(this, 1, screen, PendingIntent.FLAG_IMMUTABLE)
    val notification = builder(ALARM_CHANNEL_ID)
      .setContentTitle("Time to get up")
      .setContentText(current.name)
      .setCategory(Notification.CATEGORY_ALARM)
      .setContentIntent(pending)
      .setFullScreenIntent(pending, true)
      .setOngoing(true)
      .build()
    try {
      manager.notify(ALARM_NOTIFICATION_ID, notification)
      startActivity(screen)
    } catch (error: Exception) {
      Log.w(TAG, "Could not show the alarm screen", error)
    }
  }

  private fun startSound() {
    try {
      val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
      player = MediaPlayer().apply {
        setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
        setDataSource(this@GuidedRoutineService, uri)
        isLooping = true
        prepare()
        start()
      }
    } catch (error: Exception) {
      Log.w(TAG, "Could not play the alarm", error)
    }
    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    val pattern = longArrayOf(0, 600, 800)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0))
    } else {
      @Suppress("DEPRECATION") vibrator.vibrate(pattern, 0)
    }
  }

  private fun stopSound() {
    handler.removeCallbacks(silence)
    player?.let {
      try {
        it.stop()
      } catch (_: IllegalStateException) {
        // Never started.
      }
      it.release()
    }
    player = null
    (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).cancel()
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  /** Nobody answered: stop the noise and count the run as done. */
  private fun silenceAlarm() {
    end("done")
  }

  private fun snooze() {
    if (!ringing) return
    ringing = false
    stopSound()
    (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(ALARM_NOTIFICATION_ID)
    store.snoozeUntil = System.currentTimeMillis() + SNOOZE_MS
    setAlarm(REQUEST_RING, store.snoozeUntil)
    // The screen is usually on here; if it goes off again, that stretch counts too
    if (!isScreenOn()) onScreenOff()
    handler.post(tick)
  }

  // ── Notification ──

  private fun builder(channel: String): Notification.Builder {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, channel)
    } else {
      @Suppress("DEPRECATION") Notification.Builder(this)
    }
    return builder.setSmallIcon(applicationInfo.icon)
  }

  /** Goes foreground with an End button. Stops the service (false) when Android refuses. */
  private fun enterForeground(): Boolean {
    return try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(
          NotificationChannel(CHANNEL_ID, "Guided routine", NotificationManager.IMPORTANCE_LOW),
        )
      }
      val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
        PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE)
      }
      val stop = Intent(this, GuidedRoutineService::class.java).setAction(ACTION_STOP)
      @Suppress("DEPRECATION")
      val end = Notification.Action.Builder(
        0,
        "End",
        PendingIntent.getService(this, 2, stop, PendingIntent.FLAG_IMMUTABLE),
      ).build()
      val notification = builder(CHANNEL_ID)
        .setContentTitle(config?.name ?: "Guided routine")
        .setContentText("Running")
        .setOngoing(true)
        .setContentIntent(open)
        .addAction(end)
        .build()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      } else {
        startForeground(NOTIFICATION_ID, notification)
      }
      true
    } catch (error: Exception) {
      Log.w(TAG, "startForeground refused", error)
      stopSelf()
      false
    }
  }

  companion object {
    private const val TAG = "RecuperoGuided"
    private const val CHANNEL_ID = "recupero_guided"
    private const val ALARM_CHANNEL_ID = "recupero_guided_alarm"
    private const val NOTIFICATION_ID = 7431
    private const val ALARM_NOTIFICATION_ID = 7432
    private const val REQUEST_RING = 1
    private const val REQUEST_CAP = 2
    private const val EXTRA_CONFIG = "config"
    private const val EXTRA_MINUTES = "minutes"
    private const val GLANCE_MS = 10_000L
    private const val STAY_MS = 2 * 60_000L
    private const val SNOOZE_MS = 10 * 60_000L
    private const val RING_MS = 10 * 60_000L
    /** With no alarm, a screen-off stretch this long ends the run when the screen comes back. */
    private const val SLEPT_MS = 3 * 60 * 60_000L
    private const val MAX_RUN_MS = 18 * 60 * 60_000L

    const val ACTION_START = "expo.modules.appusage.GUIDED_START"
    /** Only brings the service back for a run that is still saved. */
    const val ACTION_RESUME = "expo.modules.appusage.GUIDED_RESUME"
    const val ACTION_STOP = "expo.modules.appusage.GUIDED_STOP"
    const val ACTION_EXTEND = "expo.modules.appusage.GUIDED_EXTEND"
    const val ACTION_RING = "expo.modules.appusage.GUIDED_RING"
    const val ACTION_UP = "expo.modules.appusage.GUIDED_UP"
    const val ACTION_SNOOZE = "expo.modules.appusage.GUIDED_SNOOZE"

    var instance: GuidedRoutineService? = null
      private set

    fun send(context: Context, action: String, config: String? = null, minutes: Int = 0): Boolean {
      val intent = Intent(context, GuidedRoutineService::class.java).setAction(action)
      if (config != null) intent.putExtra(EXTRA_CONFIG, config)
      if (minutes > 0) intent.putExtra(EXTRA_MINUTES, minutes)
      return try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent)
        else context.startService(intent)
        true
      } catch (error: Exception) {
        Log.w(TAG, "Could not reach the guided routine service", error)
        false
      }
    }
  }
}
