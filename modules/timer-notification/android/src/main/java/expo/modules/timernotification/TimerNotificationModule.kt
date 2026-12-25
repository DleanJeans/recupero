package expo.modules.timernotification

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class TimerNotificationModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("TimerNotification")

    Events("onStopped")

    OnCreate {
      current = WeakReference(this@TimerNotificationModule)
    }

    OnDestroy {
      if (current?.get() === this@TimerNotificationModule) current = null
    }

    // JSON TimerLivePlan from src/utils/timer-live-plan-utils.ts. False when Android refused to start the
    // service from the background (a still notification is shown instead).
    Function("start") { json: String ->
      TimerNotificationService.start(context, json)
    }

    Function("stop") {
      TimerNotificationService.stop(context)
    }

    Function("takeStopped") {
      TimerStopReceiver.takeStopped(context)
    }

    Function("showRankUp") { json: String ->
      TimerNotifications.showLoggedRankUp(context, json)
    }
  }

  companion object {
    private var current: WeakReference<TimerNotificationModule>? = null

    /** Tells JS, if it is running, that Stop was tapped. Otherwise it reads the stop on the next open. */
    fun notifyStopped() {
      try {
        current?.get()?.sendEvent("onStopped", emptyMap<String, Any>())
      } catch (error: Exception) {
        // JS is shutting down; takeStopped still has it.
      }
    }
  }
}
