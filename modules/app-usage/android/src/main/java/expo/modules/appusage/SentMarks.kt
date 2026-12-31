package expo.modules.appusage

import android.content.Context
import java.io.File
import org.json.JSONArray
import org.json.JSONObject

/** When a message was sent in which chat (REC-102), kept for about a week in a file Android leaves out of its backups. */
object SentMarks {
  private const val FILE = "sent-marks.json"
  private const val MAX_AGE_MS = 8L * 24 * 60 * 60 * 1000
  private const val MAX_MARKS = 1000

  /** Messages in a row are one: JS only counts a chat once per sitting. */
  private const val SAME_MS = 60_000L

  private var cached: JSONArray? = null

  private fun file(context: Context) = File(context.noBackupFilesDir, FILE)

  private fun marks(context: Context): JSONArray =
    cached ?: (try { JSONArray(file(context).readText()) } catch (_: Exception) { JSONArray() }).also { cached = it }

  private fun write(context: Context, marks: List<JSONObject>) {
    val next = JSONArray(marks)
    cached = next
    try {
      file(context).writeText(next.toString())
    } catch (_: Exception) {
      // A full disk loses the note, not the watcher.
    }
  }

  private fun list(context: Context): List<JSONObject> = marks(context).let { all -> (0 until all.length()).map { all.getJSONObject(it) } }

  @Synchronized
  fun record(context: Context, packageName: String, chat: ScreenName, now: Long) {
    val kept = list(context).filter { it.getLong("t") >= now - MAX_AGE_MS }
    if (kept.any { it.getString("p") == packageName && it.getString("n") == chat.name && now - it.getLong("t") < SAME_MS }) return
    val mark = JSONObject().put("t", now).put("p", packageName).put("n", chat.name)
    if (chat.group) mark.put("g", true)
    write(context, (kept + mark).takeLast(MAX_MARKS))
  }

  /** Sends between start and end (epoch ms) as { timestamp, packageName, name, group }. */
  @Synchronized
  fun read(context: Context, start: Long, end: Long): List<Map<String, Any>> =
    list(context).filter { it.getLong("t") in start..end }.map {
      mapOf(
        "timestamp" to it.getLong("t").toDouble(),
        "packageName" to it.getString("p"),
        "name" to it.getString("n"),
        "group" to it.optBoolean("g"),
      )
    }

  @Synchronized
  fun forget(context: Context, isGone: (packageName: String, name: String) -> Boolean) {
    val all = list(context)
    val kept = all.filterNot { isGone(it.getString("p"), it.getString("n")) }
    if (kept.size < all.size) write(context, kept)
  }
}
