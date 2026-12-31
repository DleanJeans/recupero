package expo.modules.appusage

/**
 * Works out when a message was sent in one chat app (REC-102), from how full its message box is and what is tapped,
 * never from what was typed. Plain Kotlin on purpose, like [NameReader], so the rules can be tried without a phone.
 *
 * An app empties its message box when it sends: all at once, or without a word to Android's typing events. A draft
 * deleted by hand goes a character or a word at a time, or is selected first. A tap on Send settles what is unclear.
 * Android drops that tap when the app hides the button right away, so it is never needed for a longer message.
 *
 * Functions that return a chat say that a message to it was just sent.
 */
class SendWatcher {
  /** The chat on screen. Null until the screen was read, an empty name on a screen without a chat. */
  private var chat: ScreenName? = null
  private var lastChat: ScreenName? = null

  /** How many characters the box held at the last typing event. */
  private var length = 0
  private var typed = false

  /** Since when the box is seen empty with no typing event to explain it, and in which chat. */
  private var goneAt = 0L
  private var goneFrom: ScreenName? = null
  private var deletedAt = 0L
  private var selectedAt = 0L
  private var deselectedAt = 0L

  /** Sent before the chat's name was read; counts for the chat read by then. */
  private var waitingUntil = 0L

  /** Send was tapped away from the message box (a photo, a recording); counts if the same chat is back by then. */
  private var tapUntil = 0L

  val hasText get() = typed && length > 0

  /** The app was away for a while: what is on screen is unknown again. */
  fun forget() {
    chat = null
    lastChat = null
    clearText()
    goneAt = 0L
    waitingUntil = 0L
    tapUntil = 0L
  }

  private fun clearText() {
    length = 0
    typed = false
  }

  private fun sentTo(to: ScreenName?, now: Long): ScreenName? {
    clearText()
    goneAt = 0L
    deletedAt = 0L
    selectedAt = 0L
    if (to == null) waitingUntil = now + WAIT_MS
    return to?.takeIf { it.name.isNotEmpty() }
  }

  /** The screen was read. */
  fun onPlace(found: ScreenName, now: Long): ScreenName? {
    val same = chat == null || isSame(chat, found)
    val waited = same && now <= waitingUntil
    chat = found
    waitingUntil = 0L
    if (!same) clearText()
    if (found.name.isEmpty()) return null
    val back = now <= tapUntil && isSame(lastChat, found)
    tapUntil = 0L
    lastChat = found
    return if (waited || back) found else null
  }

  /** Whether a typing event of [before] characters can only be from the message box, when Android can't say. */
  fun continues(before: Int) = hasText && before >= length

  /** The box held [before] characters, lost [removed] of them and got [added]. */
  fun onText(before: Int, removed: Int, added: Int, oneCharacter: Boolean, now: Long): ScreenName? {
    val after = before - removed + added
    if (after > 0) {
      if (added > 0) typed = true
      length = after
      selectedAt = 0L
      return null
    }
    if (before <= 0) return null
    val selected = selectedAt > 0 && (deselectedAt < selectedAt || now - deselectedAt < SELECTION_ENDS_MS)
    val from = if (goneAt > 0) goneFrom else chat
    // Shrunk to a last word before it went: backspace held down
    if (oneCharacter || selected || before * 2 <= length) {
      clearText()
      goneAt = 0L
      deletedAt = now
      return null
    }
    return sentTo(from, now)
  }

  /** Text was selected in the box, [all] of it or not. */
  fun onSelection(all: Boolean, now: Long) {
    if (all) selectedAt = now else deselectedAt = now
  }

  /**
   * The box was seen empty. True when nothing explains it yet: typing events come late, so ask [settle] again after
   * [SETTLE_MS].
   */
  fun onEmpty(now: Long): Boolean {
    if (goneAt > 0 || !hasText) return false
    goneAt = now
    goneFrom = chat
    return true
  }

  /** No typing event came to say the text was deleted: the app took it. */
  fun settle(now: Long): ScreenName? =
    if (goneAt > 0 && now - goneAt >= SETTLE_MS) sentTo(goneFrom ?: chat, now) else null

  /** Send was tapped. Away from the message box it only counts once the chat is back, and only if [elsewhere] is set. */
  fun onSendTap(elsewhere: Boolean, now: Long): ScreenName? {
    if (hasText || goneAt > 0 || (deletedAt > 0 && now - deletedAt <= TAP_LATE_MS)) {
      return sentTo(if (goneAt > 0) goneFrom else chat, now)
    }
    if (elsewhere) tapUntil = now + WAIT_MS
    return null
  }

  /** The button at the end of the message box's row was tapped: Send, or the like that takes its place. */
  fun onEndTap(now: Long): ScreenName? = sentTo(if (goneAt > 0) goneFrom else chat, now)

  companion object {
    const val SETTLE_MS = 800L
    private const val WAIT_MS = 10_000L
    private const val TAP_LATE_MS = 1_500L
    private const val SELECTION_ENDS_MS = 1_000L

    private fun isSame(a: ScreenName?, b: ScreenName) = a != null && a.name.equals(b.name, ignoreCase = true)

    /** Send in the languages these apps are likely used in here. WhatsApp's button also has an id. */
    private val SEND = setOf("send", "gửi", "senden", "envoyer", "enviar", "invia")
    private val NOT_SENDING = Regex("voice|mic|record|camera|photo|gallery|emoji|sticker|gif|more|plus|expand", RegexOption.IGNORE_CASE)

    fun isSend(label: String?) = label?.trim()?.lowercase() in SEND

    /** Buttons that could stand at the end of the row after a redesign, and send nothing by themselves. */
    fun sendsNothing(label: String?) = label != null && NOT_SENDING.containsMatchIn(label)
  }
}
