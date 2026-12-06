package expo.modules.appusage

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Which sub-behavior (e.g. "Recupero" under Claude) a tracked app's time goes to, picked on the floating overlay.
 * Each pick is saved as a mark (app, sub, time) so it works with Recupero closed; on the next usage sync JS cuts
 * the app's sessions at these marks and tags each piece with the sub that was active then.
 */
object SubMarks {
  private const val PREFS = "recupero_sub_marks"
  private const val KEY = "marks"
  private const val ACTIVE = "active:"
  private const val MAX_AGE_MS = 8L * 24 * 60 * 60 * 1000
  private const val MAX_MARKS = 3000

  /** The sub last picked for this app, or null if none was ever picked here. */
  @Synchronized
  fun active(context: Context, packageName: String): String? =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(ACTIVE + packageName, null)

  /** Saves "from `timestamp` on, this app's time goes to `subId`" and makes it the active sub. */
  @Synchronized
  fun record(context: Context, packageName: String, subId: String, timestamp: Long) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val existing = try { JSONArray(prefs.getString(KEY, "[]")) } catch (error: Exception) { JSONArray() }
    val next = JSONArray()
    val cutoff = timestamp - MAX_AGE_MS
    val start = maxOf(0, existing.length() - MAX_MARKS + 1)
    for (i in start until existing.length()) {
      val mark = existing.getJSONObject(i)
      if (mark.getLong("t") >= cutoff) next.put(mark)
    }
    next.put(JSONObject().put("t", timestamp).put("p", packageName).put("s", subId))
    prefs.edit().putString(KEY, next.toString()).putString(ACTIVE + packageName, subId).apply()
  }

  /** Marks between start and end (epoch ms) as { timestamp, packageName, subId }. */
  @Synchronized
  fun read(context: Context, start: Long, end: Long): List<Map<String, Any>> {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val marks = try { JSONArray(prefs.getString(KEY, "[]")) } catch (error: Exception) { JSONArray() }
    val result = mutableListOf<Map<String, Any>>()
    for (i in 0 until marks.length()) {
      val mark = marks.getJSONObject(i)
      val t = mark.getLong("t")
      if (t in start..end) result.add(mapOf("timestamp" to t.toDouble(), "packageName" to mark.getString("p"), "subId" to mark.getString("s")))
    }
    return result
  }
}
