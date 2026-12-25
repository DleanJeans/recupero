package expo.modules.timernotification

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.text.format.DateFormat
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Date
import java.util.Locale
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt

/** Draws the timer's notifications: the live one with the level bar, "timer stopped" and "Rank up!". */
object TimerNotifications {
  const val LIVE_ID = 0x7135
  const val STOPPED_ID = 0x7136
  const val RANK_UP_ID = 0x7137
  private const val LIVE_CHANNEL = "recupero-timer-live"
  private const val RANK_UP_CHANNEL = "recupero-rank-up"
  private const val MS_PER_MINUTE = 60_000L

  fun manager(context: Context) = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    manager(context).createNotificationChannels(
      listOf(
        NotificationChannel(LIVE_CHANNEL, "Timer (live)", NotificationManager.IMPORTANCE_LOW).apply {
          description = "The running timer and its level bar"
          setShowBadge(false)
        },
        NotificationChannel(RANK_UP_CHANNEL, "Rank up", NotificationManager.IMPORTANCE_HIGH).apply {
          description = "When a behavior reaches a new rank while Recupero is closed"
        },
      ),
    )
  }

  /** "24m", "1h 05m". */
  private fun duration(ms: Long): String {
    val minutes = (ms / MS_PER_MINUTE).coerceAtLeast(0)
    return if (minutes < 60) "${minutes}m" else String.format(Locale.US, "%dh %02dm", minutes / 60, minutes % 60)
  }

  private fun number(value: Double): String = NumberFormat.getIntegerInstance(Locale.US).format(value.toLong())

  private fun xpText(levels: Levels, xp: Double): String {
    val level = levels.at(xp)
    val size = levels.size(level)
    return if (size <= 0) "${number(floor(xp))} XP" else "${number(floor(xp - levels[level].from))}/${number(size)} XP"
  }

  private fun smallIcon(context: Context): Int {
    val id = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (id != 0) id else context.applicationInfo.icon
  }

  /** Opens Recupero, on `link` when there is one. */
  private fun openIntent(context: Context, requestCode: Int, link: String?): PendingIntent? {
    val intent = if (link != null) {
      Intent(Intent.ACTION_VIEW, Uri.parse(link)).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    } else {
      context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    }
    return PendingIntent.getActivity(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun stopIntent(context: Context, plan: TimerPlan): PendingIntent = PendingIntent.getBroadcast(
    context,
    LIVE_ID,
    Intent(context, TimerStopReceiver::class.java)
      .putExtra(TimerStopReceiver.EXTRA_BEHAVIOR_ID, plan.behaviorId)
      .putExtra(TimerStopReceiver.EXTRA_NAME, plan.name)
      .putExtra(TimerStopReceiver.EXTRA_LINK_BASE, plan.linkBase)
      .putExtra(TimerStopReceiver.EXTRA_STARTED_AT, plan.startedAt),
    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
  )

  private fun emojiBitmap(emoji: String): Bitmap {
    val size = 128
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      textSize = size * 0.72f
      textAlign = Paint.Align.CENTER
    }
    // Several emoji in one icon: shrink to fit.
    val width = paint.measureText(emoji)
    if (width > size) paint.textSize *= size / width
    val y = size / 2f - (paint.ascent() + paint.descent()) / 2
    Canvas(bitmap).drawText(emoji, size / 2f, y, paint)
    return bitmap
  }

  private const val BAR_WIDTH = 960
  private const val BAR_HEIGHT = 66
  private const val BAR_GAP = 22f

  /** A rank letter on a soft tint of its color, like the app's RankPill. Returns its width. */
  private fun drawPill(canvas: Canvas, level: Level, left: Float, alignRight: Boolean = false): Float {
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      textSize = 40f
      typeface = Typeface.DEFAULT_BOLD
      textAlign = Paint.Align.CENTER
    }
    val width = maxOf(72f, paint.measureText(level.rank) + 40f)
    val x = if (alignRight) left - width else left
    paint.color = Color.argb(56, Color.red(level.color), Color.green(level.color), Color.blue(level.color))
    canvas.drawRoundRect(RectF(x, 3f, x + width, BAR_HEIGHT - 3f), 18f, 18f, paint)
    paint.color = level.color
    canvas.drawText(level.rank, x + width / 2, BAR_HEIGHT / 2f - (paint.ascent() + paint.descent()) / 2, paint)
    return width
  }

  private fun drawTrack(canvas: Canvas, left: Float, right: Float, ratio: Double, color: Int) {
    val height = 24f
    val top = (BAR_HEIGHT - height) / 2
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.color = Color.argb(70, 160, 160, 160)
    canvas.drawRoundRect(RectF(left, top, right, top + height), height / 2, height / 2, paint)
    if (ratio <= 0) return
    paint.color = color
    val end = maxOf(left + height, left + (right - left) * ratio.toFloat())
    canvas.drawRoundRect(RectF(left, top, end, top + height), height / 2, height / 2, paint)
  }

  /** Current rank, bar, next rank. */
  private fun levelBar(levels: Levels, xp: Double): Bitmap {
    val bitmap = Bitmap.createBitmap(BAR_WIDTH, BAR_HEIGHT, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val level = levels.at(xp)
    val left = drawPill(canvas, levels[level], 0f) + BAR_GAP
    val right = if (level < levels.top) {
      BAR_WIDTH - drawPill(canvas, levels[level + 1], BAR_WIDTH.toFloat(), alignRight = true) - BAR_GAP
    } else {
      BAR_WIDTH.toFloat()
    }
    drawTrack(canvas, left, right, levels.ratio(xp), levels[level].color)
    return bitmap
  }

  /** Old rank, arrow, new rank, and the bar of the new one. */
  private fun rankUpBar(levels: Levels, from: Int, to: Int, xp: Double): Bitmap {
    val bitmap = Bitmap.createBitmap(BAR_WIDTH, BAR_HEIGHT, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    var x = drawPill(canvas, levels[from], 0f) + BAR_GAP
    val middle = BAR_HEIGHT / 2f
    val arrow = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.rgb(150, 150, 150)
      strokeWidth = 5f
      strokeCap = Paint.Cap.ROUND
    }
    canvas.drawLine(x, middle, x + 36f, middle, arrow)
    canvas.drawLine(x + 22f, middle - 14f, x + 36f, middle, arrow)
    canvas.drawLine(x + 22f, middle + 14f, x + 36f, middle, arrow)
    x += 36f + BAR_GAP
    x += drawPill(canvas, levels[to], x) + BAR_GAP
    drawTrack(canvas, x, BAR_WIDTH.toFloat(), levels.ratio(xp), levels[to].color)
    return bitmap
  }

  private fun views(context: Context, title: String, text: String?, bar: Bitmap?, meta: Pair<String, String>?): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.timer_notification)
    views.setTextViewText(R.id.timer_title, title)
    views.setTextViewText(R.id.timer_text, text ?: "")
    views.setViewVisibility(R.id.timer_text, if (text != null) View.VISIBLE else View.GONE)
    if (bar != null) views.setImageViewBitmap(R.id.timer_bar, bar)
    views.setViewVisibility(R.id.timer_bar, if (bar != null) View.VISIBLE else View.GONE)
    views.setTextViewText(R.id.timer_meta_start, meta?.first ?: "")
    views.setTextViewText(R.id.timer_meta_end, meta?.second ?: "")
    views.setViewVisibility(R.id.timer_meta, if (meta != null) View.VISIBLE else View.GONE)
    return views
  }

  /** "B in 38m", or nothing at the top rank or when the rank is too far off to say. */
  private fun nextRankText(plan: TimerPlan, levels: Levels, level: Int, now: Long): String {
    if (level >= levels.top) return ""
    val at = plan.timeOf(levels[level + 1].from) ?: return ""
    val minutes = ceil((at - now).coerceAtLeast(0) / MS_PER_MINUTE.toDouble()).toLong().coerceAtLeast(1)
    return "${levels[level + 1].rank} in ${duration(minutes * MS_PER_MINUTE)}"
  }

  /** `still`: nothing will redraw it, so the system's own clock counts instead. */
  fun live(context: Context, plan: TimerPlan, now: Long, still: Boolean = false): Notification {
    val title = if (still) plan.name else "${plan.name} · ${duration(now - plan.startedAt)}"
    val builder = NotificationCompat.Builder(context, LIVE_CHANNEL)
      .setSmallIcon(smallIcon(context))
      .setContentTitle(title)
      .setWhen(plan.startedAt)
      .setShowWhen(still)
      .setUsesChronometer(still)
      .setSubText("since " + DateFormat.getTimeFormat(context).format(Date(plan.startedAt)))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setContentIntent(openIntent(context, LIVE_ID, "${plan.linkBase}timer"))
      .addAction(0, "Stop", stopIntent(context, plan))
    plan.icon?.let { builder.setLargeIcon(emojiBitmap(it)) }
    val levels = plan.levels
    if (levels == null || !plan.showBar) return builder.setContentText("Timer running. Tap to open it.").build()
    val xp = plan.xpAt(now)
    val level = levels.at(xp)
    val xpText = xpText(levels, xp)
    val bar = levelBar(levels, xp)
    return builder
      .setContentText("${levels[level].rank} · $xpText")
      .setStyle(NotificationCompat.DecoratedCustomViewStyle())
      .setCustomContentView(views(context, title, null, bar, null))
      .setCustomBigContentView(views(context, title, null, bar, xpText to nextRankText(plan, levels, level, now)))
      .build()
  }

  fun showStopped(context: Context, name: String, ms: Long, linkBase: String) {
    ensureChannels(context)
    manager(context).notify(
      STOPPED_ID,
      NotificationCompat.Builder(context, LIVE_CHANNEL)
        .setSmallIcon(smallIcon(context))
        .setContentTitle("$name: ${duration(ms)}")
        .setContentText("Timer stopped. Tap to log it.")
        .setAutoCancel(true)
        .setSilent(true)
        .setContentIntent(openIntent(context, STOPPED_ID, "${linkBase}timer"))
        .build(),
    )
  }

  private fun rankUp(
    context: Context,
    title: String,
    body: String,
    icon: String?,
    levels: Levels,
    fromXp: Double,
    toXp: Double,
    open: PendingIntent?,
  ): NotificationCompat.Builder {
    ensureChannels(context)
    val to = levels.at(toXp)
    val next = if (to < levels.top) "Next rank: ${levels[to + 1].rank}" else "Top rank"
    // From the rank just below when the session started in the same one.
    val from = minOf(levels.at(fromXp), to - 1).coerceAtLeast(0)
    val bar = rankUpBar(levels, from, to, toXp)
    val builder = NotificationCompat.Builder(context, RANK_UP_CHANNEL)
      .setSmallIcon(smallIcon(context))
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.DecoratedCustomViewStyle())
      .setCustomContentView(views(context, title, body, null, null))
      .setCustomBigContentView(views(context, title, body, bar, next to xpText(levels, toXp)))
      .setCustomHeadsUpContentView(views(context, title, body, bar, null))
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setAutoCancel(true)
      .setContentIntent(open)
      .addAction(0, "Open", open)
    icon?.let { builder.setLargeIcon(emojiBitmap(it)) }
    return builder
  }

  fun showSessionRankUp(context: Context, plan: TimerPlan, levels: Levels, level: Int) {
    val toXp = levels[level].from
    val link = Uri.parse("${plan.linkBase}rank-up").buildUpon()
      .appendQueryParameter("behaviorId", plan.behaviorId)
      .appendQueryParameter("from", plan.startXp.toString())
      .appendQueryParameter("to", toXp.toString())
      .build()
      .toString()
    val gained = (toXp - plan.startXp).coerceAtLeast(0.0).roundToInt()
    val notification = rankUp(
      context,
      "Rank up! ${plan.name} is now ${levels[level].rank}",
      "+${number(gained.toDouble())} XP this session",
      plan.icon,
      levels,
      plan.startXp,
      toXp,
      openIntent(context, RANK_UP_ID, link),
    ).addAction(0, "Stop timer", stopIntent(context, plan)).build()
    manager(context).notify(RANK_UP_ID, notification)
  }

  /** A rank reached by a log saved while Recupero is closed. Opening the app plays its dialog. */
  fun showLoggedRankUp(context: Context, json: String) {
    try {
      val obj = JSONObject(json)
      val levels = Levels.parse(obj.optJSONArray("levels")) ?: return
      val title = obj.getString("title")
      val notification = rankUp(
        context,
        title,
        obj.getString("body"),
        obj.optString("icon").ifEmpty { null },
        levels,
        obj.getDouble("fromXp"),
        obj.getDouble("toXp"),
        openIntent(context, RANK_UP_ID + 1, null),
      ).build()
      // One per behavior, so two ranks at once both show.
      manager(context).notify(title.hashCode(), notification)
    } catch (error: Exception) {
      Log.w("RecuperoTimer", "Bad rank-up", error)
    }
  }
}
