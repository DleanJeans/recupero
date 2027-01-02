package expo.modules.appusage

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/** What one guided run does, as JS hands it over (nativeRunConfig in guided-routine-utils.ts). */
data class GuidedConfig(
  val routineId: String,
  val name: String,
  val emoji: String,
  val appPackage: String,
  val appLabel: String,
  val pressPlay: Boolean,
  /** 0 means no alarm. */
  val wakeMinutes: Int,
  val screenOffOnly: Boolean,
  val capMinutes: Int,
  val pauseMedia: Boolean,
  /** The floating timer offers a black screen with a faint countdown, which counts as screen off. */
  val dim: Boolean,
  val guardAll: Boolean,
  /** Package name to label. */
  val guardApps: Map<String, String>,
  val guardSites: List<String>,
  val style: String,
  val note: String,
) {
  val guards: Boolean get() = guardAll || guardApps.isNotEmpty() || guardSites.isNotEmpty()

  companion object {
    fun parse(json: String): GuidedConfig? = try {
      val item = JSONObject(json)
      val apps = item.optJSONArray("guardApps") ?: JSONArray()
      val sites = item.optJSONArray("guardSites") ?: JSONArray()
      GuidedConfig(
        routineId = item.getString("routineId"),
        name = item.optString("name"),
        emoji = item.optString("emoji").takeIf { it.length <= 8 } ?: "",
        appPackage = item.optString("appPackage"),
        appLabel = item.optString("appLabel"),
        pressPlay = item.optBoolean("pressPlay"),
        wakeMinutes = item.optInt("wakeMinutes"),
        screenOffOnly = item.optBoolean("screenOffOnly"),
        capMinutes = item.optInt("capMinutes"),
        pauseMedia = item.optBoolean("pauseMedia"),
        dim = item.optBoolean("dim"),
        guardAll = item.optBoolean("guardAll"),
        guardApps = (0 until apps.length()).associate {
          val app = apps.getJSONObject(it)
          app.getString("packageName") to app.optString("label")
        },
        guardSites = (0 until sites.length()).map { sites.getString(it) },
        style = item.optString("style", "countdown"),
        note = item.optString("note"),
      )
    } catch (_: Exception) {
      null
    }
  }
}

/** The run's state in SharedPreferences, so it outlives the service being restarted. */
class GuidedRunStore(context: Context) {
  private val prefs: SharedPreferences = context.getSharedPreferences("recupero_guided", Context.MODE_PRIVATE)

  var configJson: String
    get() = prefs.getString("config", "") ?: ""
    set(value) = prefs.edit().putString("config", value).apply()
  var startedAt by LongPref("startedAt")
  /** When the current screen-off stretch began; 0 while the screen is on. */
  var offStartAt by LongPref("offStartAt")
  var lastOffStartAt by LongPref("lastOffStartAt")
  var lastOnAt by LongPref("lastOnAt")
  var longestOffMs by LongPref("longestOffMs")
  var longestStartAt by LongPref("longestStartAt")
  var extraMs by LongPref("extraMs")
  var snoozeUntil by LongPref("snoozeUntil")
  var broughtBack by LongPref("broughtBack")

  val running: Boolean get() = configJson.isNotEmpty()
  val targetMs: Long
    get() {
      val minutes = GuidedConfig.parse(configJson)?.wakeMinutes ?: 0
      return if (minutes > 0) minutes * 60_000L + extraMs else 0L
    }

  fun begin(json: String, now: Long) {
    prefs.edit().clear().putString("config", json).putLong("startedAt", now).apply()
  }

  /** Ends the run and leaves its result for JS to pick up. */
  fun finish(outcome: String, now: Long) {
    val config = GuidedConfig.parse(configJson) ?: return prefs.edit().clear().apply()
    val result = JSONObject()
      .put("routineId", config.routineId)
      .put("startedAt", startedAt)
      .put("endedAt", now)
      .put("offStartAt", longestStartAt)
      .put("longestOffMs", longestOffMs)
      .put("broughtBack", broughtBack)
      .put("outcome", outcome)
      .toString()
    prefs.edit().clear().putString("result", result).apply()
  }

  fun stateJson(): String {
    val config = GuidedConfig.parse(configJson) ?: return ""
    return JSONObject()
      .put("routineId", config.routineId)
      .put("startedAt", startedAt)
      .put("offStartAt", offStartAt)
      .put("targetMs", targetMs)
      .put("broughtBack", broughtBack)
      .toString()
  }

  fun takeResult(): String {
    val result = prefs.getString("result", "") ?: ""
    if (result.isNotEmpty()) prefs.edit().remove("result").apply()
    return result
  }

  private inner class LongPref(private val key: String) {
    operator fun getValue(thisRef: Any?, property: kotlin.reflect.KProperty<*>): Long = prefs.getLong(key, 0L)
    operator fun setValue(thisRef: Any?, property: kotlin.reflect.KProperty<*>, value: Long) =
      prefs.edit().putLong(key, value).apply()
  }
}
