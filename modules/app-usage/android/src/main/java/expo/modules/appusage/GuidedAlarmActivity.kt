package expo.modules.appusage

import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import java.text.DateFormat
import java.util.Date

/** "Time to get up", shown over the lock screen while the run's alarm rings. */
class GuidedAlarmActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON,
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    val service = GuidedRoutineService.instance
    if (service == null || !service.ringing) {
      finish()
      return
    }
    current = this
    val root = GuidedViews.column(this).apply {
      setBackgroundColor(GuidedViews.DARK)
      val side = GuidedViews.dp(context, 28)
      setPadding(side, side, side, side)
    }
    val time = DateFormat.getTimeInstance(DateFormat.SHORT).format(Date())
    GuidedViews.add(root, GuidedViews.text(this, time, 56f, bold = true), 0)
    GuidedViews.add(root, GuidedViews.text(this, "Time to get up", 24f, GuidedViews.ACCENT, true), 12)
    GuidedViews.add(root, GuidedViews.text(this, service.alarmMessage(), 15f, GuidedViews.MUTED), 12)
    GuidedViews.add(root, GuidedViews.button(this, "I'm up", true) { act(GuidedRoutineService.ACTION_UP) }, 48, fill = true)
    GuidedViews.add(root, GuidedViews.button(this, "10 more minutes", false) { act(GuidedRoutineService.ACTION_SNOOZE) }, 12, fill = true)
    setContentView(root)
  }

  override fun onDestroy() {
    if (current === this) current = null
    super.onDestroy()
  }

  private fun act(action: String) {
    GuidedRoutineService.send(this, action)
    finish()
  }

  companion object {
    var current: GuidedAlarmActivity? = null
      private set
  }
}
