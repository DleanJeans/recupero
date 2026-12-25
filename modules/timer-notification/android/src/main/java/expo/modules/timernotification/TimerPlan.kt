package expo.modules.timernotification

import android.graphics.Color
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject

class Level(val rank: String, val color: Int, val from: Double)

/** The ranks and where their XP starts, lowest first. The last one is the top: its bar stays full. */
class Levels(private val items: List<Level>) {
  val top: Int get() = items.size - 1

  operator fun get(index: Int): Level = items[index.coerceIn(0, top)]

  fun at(xp: Double): Int = items.indexOfLast { it.from <= xp }.coerceAtLeast(0)

  /** XP needed for all of `level`; 0 at the top. */
  fun size(level: Int): Double = if (level >= top) 0.0 else items[level + 1].from - items[level].from

  fun ratio(xp: Double): Double {
    val level = at(xp)
    val size = size(level)
    return if (size <= 0) 1.0 else ((xp - items[level].from) / size).coerceIn(0.0, 1.0)
  }

  companion object {
    fun parse(array: JSONArray?): Levels? {
      if (array == null || array.length() == 0) return null
      return Levels(
        (0 until array.length()).map {
          val item = array.getJSONObject(it)
          Level(item.getString("rank"), Color.parseColor(item.getString("color")), item.getDouble("from"))
        },
      )
    }
  }
}

/** Everything JS worked out for the running timer (TimerLivePlan); the service only reads the clock. */
class TimerPlan(
  val behaviorId: String,
  val name: String,
  val icon: String?,
  val startedAt: Long,
  private val points: List<Pair<Long, Double>>,
  val levels: Levels?,
  val showBar: Boolean,
  val notifyRankUp: Boolean,
  val linkBase: String,
) {
  val key: String get() = "$behaviorId:$startedAt"
  val startXp: Double get() = points.firstOrNull()?.second ?: 0.0

  fun xpAt(now: Long): Double {
    val next = points.indexOfFirst { it.first > now }
    if (next == 0) return points[0].second
    if (next < 0) return points.lastOrNull()?.second ?: 0.0
    val (t0, x0) = points[next - 1]
    val (t1, x1) = points[next]
    return x0 + (x1 - x0) * (now - t0) / (t1 - t0)
  }

  /** When the XP gets to `xp`, or null if it doesn't within the plan. */
  fun timeOf(xp: Double): Long? {
    val index = points.indexOfFirst { it.second >= xp }
    if (index < 0) return null
    if (index == 0) return points[0].first
    val (t0, x0) = points[index - 1]
    val (t1, x1) = points[index]
    return t0 + ((xp - x0) / (x1 - x0) * (t1 - t0)).toLong()
  }

  companion object {
    fun parse(json: String): TimerPlan? = try {
      val obj = JSONObject(json)
      val pointArray = obj.optJSONArray("points") ?: JSONArray()
      TimerPlan(
        behaviorId = obj.getString("behaviorId"),
        name = obj.getString("name"),
        icon = obj.optString("icon").ifEmpty { null },
        startedAt = obj.getDouble("startedAt").toLong(),
        points = (0 until pointArray.length()).map {
          val point = pointArray.getJSONArray(it)
          point.getDouble(0).toLong() to point.getDouble(1)
        },
        levels = Levels.parse(obj.optJSONArray("levels")),
        showBar = obj.optBoolean("showBar"),
        notifyRankUp = obj.optBoolean("notifyRankUp"),
        linkBase = obj.getString("linkBase"),
      )
    } catch (error: Exception) {
      Log.w("RecuperoTimer", "Bad timer plan", error)
      null
    }
  }
}
