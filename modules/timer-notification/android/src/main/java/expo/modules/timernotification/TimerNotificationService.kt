package expo.modules.timernotification

import android.app.ActivityManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log

/**
 * Foreground service behind the running timer's notification: moves its level bar with the clock and tells about a
 * rank reached while Recupero isn't on screen. JS hands over a plan with the XP worked out ahead.
 */
class TimerNotificationService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var plan: TimerPlan? = null
  private val tick = object : Runnable {
    override fun run() {
      val current = plan ?: return
      val now = System.currentTimeMillis()
      TimerNotifications.manager(this@TimerNotificationService)
        .notify(TimerNotifications.LIVE_ID, TimerNotifications.live(this@TimerNotificationService, current, now))
      checkRank(current, now)
      handler.postDelayed(this, TICK_MS)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val parsed = intent?.getStringExtra(EXTRA_PLAN)?.let { TimerPlan.parse(it) }
    if (parsed == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    plan = parsed
    TimerNotifications.ensureChannels(this)
    val now = System.currentTimeMillis()
    val notification = TimerNotifications.live(this, parsed, now)
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        startForeground(TimerNotifications.LIVE_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      } else {
        startForeground(TimerNotifications.LIVE_ID, notification)
      }
    } catch (error: Exception) {
      // Still show it (without a moving bar) rather than crash.
      Log.w(TAG, "startForeground refused", error)
      TimerNotifications.manager(this)
        .notify(TimerNotifications.LIVE_ID, TimerNotifications.live(this, parsed, now, still = true))
      handler.removeCallbacks(tick)
      plan = null
      stopSelf()
      return START_NOT_STICKY
    }
    checkRank(parsed, now)
    handler.removeCallbacks(tick)
    handler.postDelayed(tick, TICK_MS)
    // Android restarts the service with the same plan if it had to close it for memory.
    return START_REDELIVER_INTENT
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    plan = null
    super.onDestroy()
  }

  /** A new timer starts from its current rank; after that every higher rank is told once. */
  private fun checkRank(plan: TimerPlan, now: Long) {
    val levels = plan.levels ?: return
    val xp = plan.xpAt(now)
    val level = levels.at(xp)
    if (rankKey != plan.key) {
      rankKey = plan.key
      rankLevel = level
      return
    }
    if (level <= rankLevel) return
    rankLevel = level
    if (plan.notifyRankUp && !isAppOnScreen()) TimerNotifications.showSessionRankUp(this, plan, levels, level)
  }

  private fun isAppOnScreen(): Boolean {
    val state = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(state)
    return state.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  companion object {
    private const val TAG = "RecuperoTimer"
    private const val EXTRA_PLAN = "plan"
    private const val TICK_MS = 5_000L

    // Kept over plan updates (a log saved meanwhile sends a new one).
    private var rankKey: String? = null
    private var rankLevel = 0

    fun start(context: Context, json: String): Boolean {
      // Never launch the service with a plan it can't read: it would have to stop before startForeground.
      val plan = TimerPlan.parse(json) ?: return false
      TimerNotifications.manager(context).cancel(TimerNotifications.STOPPED_ID)
      val intent = Intent(context, TimerNotificationService::class.java).putExtra(EXTRA_PLAN, json)
      return try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent)
        else context.startService(intent)
        true
      } catch (error: Exception) {
        // Android 12+ may refuse a foreground service started from the background. Show a still notification
        // instead; its clock keeps counting, and the bar catches up when Recupero opens.
        Log.w(TAG, "Couldn't start the timer service", error)
        TimerNotifications.ensureChannels(context)
        TimerNotifications.manager(context)
          .notify(TimerNotifications.LIVE_ID, TimerNotifications.live(context, plan, System.currentTimeMillis(), still = true))
        false
      }
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, TimerNotificationService::class.java))
      TimerNotifications.manager(context).cancel(TimerNotifications.LIVE_ID)
    }
  }
}
