package expo.modules.appusage

import android.content.Context
import java.io.File
import org.json.JSONArray
import org.json.JSONObject

/** Numbers read from WhatsApp contact info pages, to fill in a person's phone. Left out of Android's backups. */
object WhatsAppNumbers {
  private const val FILE = "whatsapp-numbers.json"
  private const val MAX = 500

  private fun file(context: Context) = File(context.noBackupFilesDir, FILE)

  private fun load(context: Context) =
    try { JSONArray(file(context).readText()) } catch (_: Exception) { JSONArray() }

  /** One number per name, the latest. */
  @Synchronized
  fun record(context: Context, name: String, phone: String, time: Long) {
    val saved = load(context)
    val others = (0 until saved.length()).map { saved.getJSONObject(it) }
    // The page redraws all the time: write only what is new
    if (others.any { it.getString("name") == name && it.getString("phone") == phone }) return
    val next = JSONArray()
    others.filter { !it.getString("name").equals(name, ignoreCase = true) }.takeLast(MAX - 1).forEach { next.put(it) }
    next.put(JSONObject().put("name", name).put("phone", phone).put("at", time))
    try {
      file(context).writeText(next.toString())
    } catch (_: Exception) {
      // A full disk loses the number, not the watcher.
    }
  }

  @Synchronized
  fun read(context: Context): List<Map<String, Any>> {
    val saved = load(context)
    return (0 until saved.length()).map { saved.getJSONObject(it) }.map {
      mapOf("name" to it.getString("name"), "phone" to it.getString("phone"), "at" to it.getLong("at").toDouble())
    }
  }
}
