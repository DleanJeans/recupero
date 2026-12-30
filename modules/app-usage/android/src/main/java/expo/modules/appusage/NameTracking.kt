package expo.modules.appusage

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.graphics.Rect
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityNodeInfo
import java.io.File
import org.json.JSONArray
import org.json.JSONObject

/**
 * Notes which chat (WhatsApp, Messenger) or project (Claude, Claude Duet) is open, in the apps switched on in
 * Recupero (REC-102). JS turns the notes and Android's usage events into time per person and project.
 *
 * - Reads only the top of the screen (and on WhatsApp's contact info page, the name and number fields). In Claude Duet a thread's title sits in the scrolling page, so headings near
 *   the top are looked at there, but only a ticket code ("REC") is ever kept from them. Message boxes are skipped.
 * - The notes stay in a file that Android leaves out of its own backups.
 * - Opening another project moves the app's time to that project's sub-behavior; a chip tapped by hand stands until then.
 */
object NameTracking {
  private const val PREFS = "recupero_name_tracking"
  private const val KEY_CONFIG = "config"
  private const val FILE = "name-marks.json"
  private const val MAX_AGE_MS = 8L * 24 * 60 * 60 * 1000
  private const val MAX_MARKS = 5000
  private const val MAX_NODES = 600
  private const val TOP_BAR_DP = 112
  private const val DUET_TITLE_DP = 240

  /** A new screen draws in steps; look once it has settled. Messages coming in ask for a look all the time. */
  private const val SETTLE_MS = 600L
  private const val MIN_GAP_MS = 1500L

  /** After this long without the app, its name is noted again even if it is the same, so JS knows it was read anew. */
  private const val AWAY_MS = 60_000L

  private val handler = Handler(Looper.getMainLooper())
  private val reader = NameReader()
  private var scheduled = false
  private var lastLookAt = 0L
  private val lastEventAt = HashMap<String, Long>()
  private val noteAgain = HashSet<String>()

  private class Config(val packages: Set<String>, val subs: Map<String, Map<String, String>>, val other: Map<String, String>)

  @Volatile private var cachedConfig: Config? = null
  @Volatile private var cachedMarks: JSONArray? = null

  /** JSON of { packages: [], subs: { package: { lowercase name: subId } }, other: { package: subId } }. */
  fun configure(context: Context, json: String) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_CONFIG, json).apply()
    cachedConfig = null
    // What the ten-minute reading test of earlier versions kept.
    context.deleteSharedPreferences("recupero_reading_test")
  }

  fun packages(context: Context): Set<String> = config(context).packages

  private fun config(context: Context): Config {
    cachedConfig?.let { return it }
    val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_CONFIG, null) ?: "{}"
    val parsed = try {
      val json = JSONObject(raw)
      val packages = json.optJSONArray("packages") ?: JSONArray()
      val subs = json.optJSONObject("subs") ?: JSONObject()
      val other = json.optJSONObject("other") ?: JSONObject()
      Config(
        (0 until packages.length()).map { packages.getString(it) }.toSet(),
        subs.keys().asSequence().associateWith { textMap(subs.getJSONObject(it)) },
        textMap(other),
      )
    } catch (_: Exception) {
      Config(emptySet(), emptyMap(), emptyMap())
    }
    cachedConfig = parsed
    return parsed
  }

  private fun textMap(json: JSONObject): Map<String, String> = json.keys().asSequence().associateWith { json.getString(it) }

  /** Called for every event from one of [packages]; looks at the screen once it settles. */
  fun onEvent(service: AccessibilityService, packageName: String) {
    val now = System.currentTimeMillis()
    if (now - (lastEventAt[packageName] ?: 0L) > AWAY_MS) noteAgain.add(packageName)
    lastEventAt[packageName] = now
    if (scheduled) return
    scheduled = true
    handler.postDelayed({
      scheduled = false
      lastLookAt = System.currentTimeMillis()
      try {
        look(service)
      } catch (_: Exception) {
        // A screen that changes while it is read must never break the watcher.
      }
    }, maxOf(SETTLE_MS, lastLookAt + MIN_GAP_MS - now))
  }

  private fun look(service: AccessibilityService) {
    val root = service.rootInActiveWindow ?: return
    val packageName = root.packageName?.toString() ?: return
    val config = config(service)
    if (packageName !in config.packages) return
    val now = System.currentTimeMillis()
    if (packageName.startsWith("com.whatsapp")) readNumber(service, root, packageName, now)
    val subs = config.subs[packageName].orEmpty()
    val labels = readLabels(root, packageName, service.resources.displayMetrics.density)
    val found = reader.read(packageName, labels, now) { keyOf(it) in subs } ?: return

    val last = lastMark(service, packageName)
    val changed = last?.optString("n") != found.name
    if (!changed && packageName !in noteAgain) return
    noteAgain.remove(packageName)
    save(service, packageName, found, now)

    val other = config.other[packageName]
    if (!changed || other == null) return
    val subId = subs[keyOf(found.name)] ?: other
    SubMarks.record(service, packageName, subId, now, auto = true)
    TimerOverlayService.instance?.onActiveSubChanged(packageName, subId)
  }

  /** Saves the number shown on a WhatsApp contact info page. Fields are found by id; nothing else is read. */
  private fun readNumber(context: Context, root: AccessibilityNodeInfo, packageName: String, now: Long) {
    val fields = NameReader.CONTACT_INFO_IDS.mapNotNull { id ->
      val text = root.findAccessibilityNodeInfosByViewId("$packageName:id/$id").firstOrNull()?.text?.toString()
      text?.let { id to it }
    }.toMap()
    val (name, phone) = reader.readContactInfo(fields) ?: return
    WhatsAppNumbers.record(context, name, phone, now)
  }

  /** The same key as nameKey in src/utils/name-tracking-utils.ts. */
  private fun keyOf(name: String) = name.trim().lowercase()

  private fun readLabels(root: AccessibilityNodeInfo, packageName: String, density: Float): List<NameLabel> {
    val window = Rect().also { root.getBoundsInScreen(it) }
    val barBottom = window.top + (TOP_BAR_DP * density).toInt()
    val titleBottom = window.top + (DUET_TITLE_DP * density).toInt()
    val duet = packageName == NameReader.DUET
    val deepest = if (duet) titleBottom else barBottom
    val labels = mutableListOf<NameLabel>()
    val bounds = Rect()
    var visited = 0

    fun walk(node: AccessibilityNodeInfo, depth: Int, wasInList: Boolean) {
      if (visited++ >= MAX_NODES || depth > 40 || node.isEditable) return
      val cls = node.className?.toString().orEmpty()
      if (cls.contains("WebView") || cls.contains("SurfaceView")) return
      val inList = wasInList || node.isScrollable
      if (inList && !duet) return
      node.getBoundsInScreen(bounds)
      if (!bounds.isEmpty && bounds.top > deepest) return
      val heading = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P && node.isHeading
      val limit = if (duet && heading) titleBottom else barBottom
      if (!bounds.isEmpty && bounds.bottom <= limit && (!inList || heading)) {
        val text = node.text?.toString()?.trim()?.ifEmpty { null }
        val desc = node.contentDescription?.toString()?.trim()?.ifEmpty { null }
        if (text != null || desc != null) {
          labels.add(
            NameLabel(
              id = node.viewIdResourceName?.substringAfter(":id/").orEmpty(),
              cls = cls.substringAfterLast('.'),
              text = text,
              desc = desc,
              left = bounds.left - window.left,
              top = bounds.top - window.top,
              heading = heading,
              tap = node.isClickable,
              inList = inList,
            ),
          )
        }
      }
      for (i in 0 until node.childCount) walk(node.getChild(i) ?: continue, depth + 1, inList)
    }
    walk(root, 0, false)
    return labels
  }

  private fun file(context: Context) = File(context.noBackupFilesDir, FILE)

  @Synchronized
  private fun marks(context: Context): JSONArray {
    cachedMarks?.let { return it }
    val saved = try { JSONArray(file(context).readText()) } catch (_: Exception) { JSONArray() }
    cachedMarks = saved
    return saved
  }

  private fun lastMark(context: Context, packageName: String): JSONObject? {
    val marks = marks(context)
    for (i in marks.length() - 1 downTo 0) {
      val mark = marks.getJSONObject(i)
      if (mark.getString("p") == packageName) return mark
    }
    return null
  }

  @Synchronized
  private fun save(context: Context, packageName: String, found: ScreenName, now: Long) {
    val mark = JSONObject().put("t", now).put("p", packageName).put("n", found.name)
    if (found.group) mark.put("g", true)
    if (found.code) mark.put("c", true)
    val existing = marks(context)
    val next = JSONArray()
    for (i in maxOf(0, existing.length() - MAX_MARKS + 1) until existing.length()) {
      val old = existing.getJSONObject(i)
      if (old.getLong("t") >= now - MAX_AGE_MS) next.put(old)
    }
    next.put(mark)
    write(context, next)
  }

  private fun write(context: Context, marks: JSONArray) {
    cachedMarks = marks
    try {
      file(context).writeText(marks.toString())
    } catch (_: Exception) {
      // A full disk loses the note, not the watcher.
    }
  }

  /** Names seen between start and end (epoch ms) as { timestamp, packageName, name, group, code }. */
  @Synchronized
  fun read(context: Context, start: Long, end: Long): List<Map<String, Any>> {
    val marks = marks(context)
    return (0 until marks.length()).map { marks.getJSONObject(it) }.filter { it.getLong("t") in start..end }.map {
      mapOf(
        "timestamp" to it.getLong("t").toDouble(),
        "packageName" to it.getString("p"),
        "name" to it.getString("n"),
        "group" to it.optBoolean("g"),
        "code" to it.optBoolean("c"),
      )
    }
  }

  /** Takes these names (JSON array of { packageName, name }) out of the notes; their time then belongs to no one. */
  @Synchronized
  fun forget(context: Context, json: String) {
    val names = JSONArray(json)
    val gone = (0 until names.length()).map { names.getJSONObject(it) }
      .map { it.getString("packageName") to keyOf(it.getString("name")) }.toSet()
    val next = JSONArray()
    val marks = marks(context)
    for (i in 0 until marks.length()) {
      val mark = marks.getJSONObject(i)
      if (mark.getString("p") to keyOf(mark.getString("n")) !in gone) next.put(mark)
      else next.put(JSONObject().put("t", mark.getLong("t")).put("p", mark.getString("p")).put("n", ""))
    }
    write(context, next)
  }
}
