package expo.modules.appusage

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.graphics.Rect
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONArray
import org.json.JSONObject

/**
 * Reading test (REC-102): for ten minutes after the user starts it, notes what WhatsApp, Messenger, Claude and
 * Claude Duet show at the top of the screen, to learn whether the chat or project name can be read there.
 *
 * Kept small on purpose:
 * - only the top bar, plus the grey hint of an empty message box (Claude Duet may name the channel there);
 * - never the inside of a scrolling list, which is where messages are, and never typed text;
 * - only on this phone, at most [MAX_SCREENS] different screens; ones older than a day go when Settings opens.
 */
object ReadingTest {
  val PACKAGES = setOf(
    "com.whatsapp",
    "com.whatsapp.w4b",
    "com.facebook.orca",
    "com.anthropic.claude",
    "com.anthropic.aibo",
  )

  /** Their lists hold the user's own chats with Claude, so a heading inside one (a project page's title) may be read. */
  private val CLAUDE_PACKAGES = setOf("com.anthropic.claude", "com.anthropic.aibo")

  private const val PREFS = "recupero_reading_test"
  private const val KEY_UNTIL = "until"
  private const val KEY_SCREENS = "screens"
  private const val DURATION_MS = 10L * 60 * 1000
  private const val MAX_AGE_MS = 24L * 60 * 60 * 1000
  private const val MAX_SCREENS = 40
  private const val MAX_NODES = 600
  private const val MAX_LABELS = 15
  private const val MAX_LABEL_LENGTH = 80

  /** How far down the screen the top bar reaches, and how far down a Claude project page's title may sit. */
  private const val TOP_BAR = 0.14
  private const val HEADING_AREA = 0.30

  /** A new screen draws in steps; look once it has settled. */
  private const val SETTLE_MS = 700L

  private val handler = Handler(Looper.getMainLooper())
  private var captureScheduled = false

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun isRunning(context: Context): Boolean = System.currentTimeMillis() < prefs(context).getLong(KEY_UNTIL, 0L)

  /** Starts a fresh ten-minute test and returns when it ends (epoch ms). */
  @Synchronized
  fun start(context: Context): Long {
    val until = System.currentTimeMillis() + DURATION_MS
    prefs(context).edit().putLong(KEY_UNTIL, until).remove(KEY_SCREENS).apply()
    return until
  }

  @Synchronized
  fun stop(context: Context) {
    prefs(context).edit().remove(KEY_UNTIL).apply()
  }

  /** Stops the test and deletes everything it read. */
  @Synchronized
  fun clear(context: Context) {
    prefs(context).edit().clear().apply()
  }

  /** { until, screens: [{ t, p, v, labels, box, lists }] } as JSON. Deletes screens older than a day. */
  @Synchronized
  fun read(context: Context): String {
    val prefs = prefs(context)
    val screens = freshScreens(context)
    if (screens.length() == 0) prefs.edit().remove(KEY_SCREENS).apply()
    else prefs.edit().putString(KEY_SCREENS, screens.toString()).apply()
    return JSONObject().put("until", prefs.getLong(KEY_UNTIL, 0L)).put("screens", screens).toString()
  }

  /** Called for every event from one of [PACKAGES] while the test runs; looks at the screen once it settles. */
  fun onEvent(service: AccessibilityService) {
    if (captureScheduled) return
    captureScheduled = true
    handler.postDelayed({
      captureScheduled = false
      try {
        capture(service)
      } catch (_: Exception) {
        // A screen that changes while it is read must never break the watcher.
      }
    }, SETTLE_MS)
  }

  private fun capture(service: AccessibilityService) {
    if (!isRunning(service)) return
    val root = service.rootInActiveWindow ?: return
    val packageName = root.packageName?.toString() ?: return
    if (packageName !in PACKAGES) return
    val screen = readScreen(root, packageName, service.resources.displayMetrics.heightPixels)
    screen.put("v", appVersion(service, packageName))
    save(service, screen)
  }

  private fun readScreen(root: AccessibilityNodeInfo, packageName: String, height: Int): JSONObject {
    val labels = JSONArray()
    var box: String? = null
    var lists = 0
    var visited = 0
    val bounds = Rect()

    fun addLabel(node: AccessibilityNodeInfo, limit: Double) {
      node.getBoundsInScreen(bounds)
      if (bounds.isEmpty || bounds.bottom > height * limit || labels.length() >= MAX_LABELS) return
      // A pinned message sits right under a chat's top bar.
      if (node.viewIdResourceName?.contains("pin", ignoreCase = true) == true) return
      val text = clean(node.text)
      val description = clean(node.contentDescription)
      if (text == null && description == null) return
      labels.put(
        JSONObject()
          .put("id", node.viewIdResourceName?.substringAfter(":id/").orEmpty())
          .put("cls", node.className?.toString()?.substringAfterLast('.').orEmpty())
          .put("text", text ?: JSONObject.NULL)
          .put("desc", description ?: JSONObject.NULL)
          .put("top", bounds.top)
          .put("left", bounds.left)
          .put("heading", isHeading(node))
          .put("tap", node.isClickable),
      )
    }

    fun walk(node: AccessibilityNodeInfo, depth: Int, inList: Boolean) {
      if (visited++ >= MAX_NODES || depth > 40) return
      val cls = node.className?.toString().orEmpty()
      if (cls.contains("WebView") || cls.contains("SurfaceView")) return
      if (node.isEditable) {
        if (box == null) box = emptyBoxHint(node)
        return
      }
      val nowInList = inList || node.isScrollable
      if (node.isScrollable) lists++
      if (nowInList && packageName !in CLAUDE_PACKAGES) return
      if (!nowInList) addLabel(node, TOP_BAR) else if (isHeading(node)) addLabel(node, HEADING_AREA)
      for (i in 0 until node.childCount) walk(node.getChild(i) ?: continue, depth + 1, nowInList)
    }
    walk(root, 0, false)

    return JSONObject()
      .put("t", System.currentTimeMillis())
      .put("p", packageName)
      .put("labels", labels)
      .put("box", box ?: JSONObject.NULL)
      .put("lists", lists)
  }

  /** The hint of an empty text box ("Message #recupero"). Null once anything is typed, so drafts are never read. */
  private fun emptyBoxHint(node: AccessibilityNodeInfo): String? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null
    if (!node.text.isNullOrEmpty() && !node.isShowingHintText) return null
    clean(node.hintText)?.let { return it }
    // Compose draws the hint as a child label instead.
    for (i in 0 until node.childCount) clean(node.getChild(i)?.text)?.let { return it }
    return null
  }

  private fun isHeading(node: AccessibilityNodeInfo) = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && node.isHeading

  private fun clean(label: CharSequence?): String? =
    label?.toString()?.trim()?.take(MAX_LABEL_LENGTH)?.takeIf { it.isNotEmpty() }

  private fun appVersion(context: Context, packageName: String): String =
    try {
      context.packageManager.getPackageInfo(packageName, 0).versionName.orEmpty()
    } catch (_: Exception) {
      ""
    }

  private fun freshScreens(context: Context): JSONArray {
    val saved = JSONArray(prefs(context).getString(KEY_SCREENS, "[]"))
    val cutoff = System.currentTimeMillis() - MAX_AGE_MS
    val fresh = JSONArray()
    for (i in 0 until saved.length()) {
      val screen = saved.getJSONObject(i)
      if (screen.getLong("t") >= cutoff) fresh.put(screen)
    }
    return fresh
  }

  /** Adds a screen unless one that says the same is already there. */
  @Synchronized
  private fun save(context: Context, screen: JSONObject) {
    val screens = freshScreens(context)
    if (screens.length() >= MAX_SCREENS) return
    val key = contentKey(screen)
    for (i in 0 until screens.length()) if (contentKey(screens.getJSONObject(i)) == key) return
    screens.put(screen)
    prefs(context).edit().putString(KEY_SCREENS, screens.toString()).apply()
  }

  private fun contentKey(screen: JSONObject): String {
    val labels = screen.getJSONArray("labels")
    val words = (0 until labels.length()).map {
      val label = labels.getJSONObject(it)
      "${label.optString("id")}|${label.optString("text")}|${label.optString("desc")}"
    }
    return "${screen.getString("p")}|${screen.optString("box")}|$words"
  }
}
