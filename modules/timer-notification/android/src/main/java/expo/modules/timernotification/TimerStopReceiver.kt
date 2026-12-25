package expo.modules.timernotification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** Stop on the timer notification. Works with Recupero closed: the time is kept until JS reads it. */
class TimerStopReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val behaviorId = intent.getStringExtra(EXTRA_BEHAVIOR_ID) ?: return
    val name = intent.getStringExtra(EXTRA_NAME) ?: return
    val linkBase = intent.getStringExtra(EXTRA_LINK_BASE) ?: return
    val startedAt = intent.getLongExtra(EXTRA_STARTED_AT, 0L)
    val stoppedAt = System.currentTimeMillis()
    val stopped = JSONObject()
      .put("behaviorId", behaviorId)
      .put("startedAt", startedAt)
      .put("stoppedAt", stoppedAt)
      .toString()
    // commit, not apply: the process may be closed right after this.
    prefs(context).edit().putString(KEY_STOPPED, stopped).commit()
    TimerNotificationService.stop(context)
    TimerNotifications.manager(context).cancel(TimerNotifications.RANK_UP_ID)
    TimerNotifications.showStopped(context, name, stoppedAt - startedAt, linkBase)
    TimerNotificationModule.notifyStopped()
  }

  companion object {
    const val EXTRA_BEHAVIOR_ID = "behaviorId"
    const val EXTRA_NAME = "name"
    const val EXTRA_LINK_BASE = "linkBase"
    const val EXTRA_STARTED_AT = "startedAt"
    private const val KEY_STOPPED = "stopped"

    private fun prefs(context: Context) = context.getSharedPreferences("recupero-timer-notification", Context.MODE_PRIVATE)

    fun takeStopped(context: Context): String? {
      val stopped = prefs(context).getString(KEY_STOPPED, null) ?: return null
      prefs(context).edit().remove(KEY_STOPPED).apply()
      return stopped
    }
  }
}
