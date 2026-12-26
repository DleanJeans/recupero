package expo.modules.appusage

import android.content.Context

/**
 * The user's own say over the floating timer: dropped on Dismiss, or shown / hidden with the button in its
 * notification, the switch in Recupero's Settings or the line on the Timer screen. Saved, so it survives the service
 * stopping between apps and Recupero opening or closing. Hidden stays hidden in every app until the user shows it.
 */
internal class OverlayChoice(var dismissed: Boolean = false, var userShown: Boolean? = null) {
  /** [defaultShown]: shown when the user has not chosen (while a timer tracks another app). */
  fun shown(defaultShown: Boolean): Boolean = !dismissed && (userShown ?: defaultShown)

  /** Hidden by the user, not just by default. */
  val hiddenByUser: Boolean
    get() = dismissed || userShown == false

  fun dismiss() {
    dismissed = true
  }

  /** Shows it (also for timers hidden by default, when one of those is what runs now) or hides it everywhere. */
  fun setShown(show: Boolean, defaultShown: Boolean) {
    dismissed = !show
    userShown = if (show && !defaultShown) true else null
  }

  /** The notification button flips between shown and hidden. */
  fun toggle(defaultShown: Boolean) = setShown(!shown(defaultShown), defaultShown)

  fun save(context: Context) {
    // userShown as an int: -1 not chosen, 0 hidden (older builds), 1 shown
    val code = when (userShown) {
      null -> -1
      false -> 0
      true -> 1
    }
    context.getSharedPreferences(TimerOverlayService.PREFS, Context.MODE_PRIVATE).edit()
      .putBoolean("dismissed", dismissed).putInt("userShown", code)
      .apply()
  }

  companion object {
    fun load(context: Context): OverlayChoice {
      val saved = context.getSharedPreferences(TimerOverlayService.PREFS, Context.MODE_PRIVATE)
      return OverlayChoice(
        saved.getBoolean("dismissed", false),
        when (saved.getInt("userShown", -1)) {
          0 -> false
          1 -> true
          else -> null
        },
      )
    }
  }
}
