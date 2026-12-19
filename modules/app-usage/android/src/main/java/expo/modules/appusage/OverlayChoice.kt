package expo.modules.appusage

/**
 * The user's own say over the floating timer: dropped on Dismiss, or "Hide overlay" / "Show overlay" in its
 * notification. The service saves it, so it survives the service stopping between apps and Recupero opening or
 * closing; only the notification button undoes a dismiss.
 */
internal class OverlayChoice(var dismissed: Boolean = false, var userShown: Boolean? = null) {
  /** [defaultShown]: shown when the user has not chosen (while a timer tracks another app). */
  fun shown(defaultShown: Boolean): Boolean = !dismissed && (userShown ?: defaultShown)

  fun dismiss() {
    dismissed = true
  }

  /** The notification button flips between shown and hidden; a choice that matches the default goes back to it. */
  fun toggle(defaultShown: Boolean) {
    val show = !shown(defaultShown)
    dismissed = false
    userShown = if (show == defaultShown) null else show
  }

  /** userShown stored as an int: -1 not chosen, 0 hidden, 1 shown. */
  fun userShownCode(): Int = when (userShown) {
    null -> -1
    false -> 0
    true -> 1
  }

  companion object {
    fun fromSaved(dismissed: Boolean, userShownCode: Int) =
      OverlayChoice(dismissed, when (userShownCode) { 0 -> false; 1 -> true; else -> null })
  }
}
