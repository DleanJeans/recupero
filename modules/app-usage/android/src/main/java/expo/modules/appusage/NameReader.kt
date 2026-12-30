package expo.modules.appusage

/** One label at the top of an app's screen. Positions are pixels from the window's own top left corner. */
data class NameLabel(
  val id: String = "",
  val cls: String = "",
  val text: String? = null,
  val desc: String? = null,
  val left: Int = 0,
  val top: Int = 0,
  val heading: Boolean = false,
  val tap: Boolean = false,
  /** Inside a scrolling list. Read only to find a ticket code in a Claude Duet thread's title. */
  val inList: Boolean = false,
)

/** What a screen is about: a person, group, project or channel. An empty name is a screen without one. */
data class ScreenName(
  val name: String,
  /** WhatsApp says the chat is a group. */
  val group: Boolean = false,
  /** The name is the code of a thread title ("REC" of "REC-12: Fix it"). */
  val code: Boolean = false,
)

/**
 * Works out which chat or project the top of a screen names (REC-102). Plain Kotlin on purpose: no Android classes,
 * so the rules can be tried without a phone. Every function returns null when the screen can't tell (still drawing,
 * or a sheet on top), which leaves the last answer standing.
 */
class NameReader {
  /** The Claude project or Duet channel opened last, for a thread that doesn't say which one it is in. */
  private val places = HashMap<String, String>()
  private val seenAt = HashMap<String, Long>()

  /** Where threads without a code were opened from, by title. In memory only. */
  private val threads = object : LinkedHashMap<String, String>(16, 0.75f, true) {
    override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, String>?) = size > MAX_THREADS
  }
  private var duetCode: String? = null

  /** [isKnownCode]: codes matched to a project. A chat outside any project counts only for those. */
  fun read(packageName: String, labels: List<NameLabel>, now: Long, isKnownCode: (String) -> Boolean): ScreenName? {
    if (labels.isEmpty()) return null
    if (now - (seenAt[packageName] ?: 0L) > FORGET_PLACE_MS) places.remove(packageName)
    seenAt[packageName] = now
    return when (packageName) {
      "com.whatsapp", "com.whatsapp.w4b" -> readWhatsApp(labels)
      "com.facebook.orca" -> readMessenger(labels)
      CLAUDE -> readClaude(labels, isKnownCode)
      DUET -> readDuet(labels)
      else -> null
    }
  }

  /**
   * The name and number on a WhatsApp contact info page, from the few fields that page has ([CONTACT_INFO_IDS]).
   * Someone not in your contacts is titled with the number, and their own name sits under it ("~Sam").
   */
  fun readContactInfo(fields: Map<String, String>): Pair<String, String>? {
    val title = clean(fields["contact_title"] ?: fields["business_title"]) ?: return null
    val others = listOf("contact_info_phone_number", "contact_subtitle", "business_subtitle").mapNotNull { clean(fields[it]) }
    val phone = (others + title).firstOrNull { isPhone(it) } ?: return null
    if (!isPhone(title)) return title to phone
    val own = others.firstOrNull { it.startsWith("~") }?.let { clean(it.removePrefix("~")) }
    return (own ?: title) to phone
  }

  private fun readWhatsApp(labels: List<NameLabel>): ScreenName {
    val name = clean(labels.firstOrNull { it.id == "conversation_contact_name" }?.text) ?: return NONE
    val group = labels.any { label ->
      label.id.startsWith("menuitem_group") ||
        (label.id == "contact_photo_view" && label.desc?.startsWith("Group") == true)
    }
    return ScreenName(name, group)
  }

  /**
   * The title is a button described "Mai Anh, Thread details" around a heading "Mai Anh". Matching the two works in
   * any language. A screen with only a back button is still opening, or one of the chat's own pages.
   */
  private fun readMessenger(labels: List<NameLabel>): ScreenName? {
    val titles = labels.filter { it.heading && it.tap }.mapNotNull { it.desc }
    val name = labels.firstOrNull { label ->
      label.heading && !label.tap && !label.text.isNullOrBlank() && titles.any { it.startsWith("${label.text},") }
    }?.text
    clean(name)?.let { return ScreenName(it) }
    return if (labels.any { it.desc == "Back" }) null else NONE
  }

  /** A project page has "Open overview" beside its title. A thread has "Session menu" and shows only its own title. */
  private fun readClaude(labels: List<NameLabel>, isKnownCode: (String) -> Boolean): ScreenName? {
    val bar = labels.filter { !it.inList }
    val has = { desc: String -> bar.any { it.desc == desc } }
    if (has("Open overview")) {
      val project = clean(bar.firstOrNull { it.cls == "TextView" && !it.heading && it.text != null }?.text) ?: return null
      places[CLAUDE] = project
      return ScreenName(project)
    }
    val title = clean(bar.firstOrNull { it.cls == "TextView" && it.heading }?.text)
    val code = title?.let { codeOf(it) }
    if (has("Session menu")) {
      if (title == null) return null
      if (code != null) return ScreenName(code, code = true)
      val project = threads[title] ?: places[CLAUDE] ?: return NONE
      threads[title] = project
      return ScreenName(project)
    }
    // The menu button is on the pages outside projects: chats of their own and the lists.
    if (has("Open menu")) {
      places.remove(CLAUDE)
      return if (code != null && isKnownCode(code)) ScreenName(code, code = true) else NONE
    }
    return null
  }

  /**
   * A channel is titled "recupero channel". Its threads have no such button, but like the channel they keep an
   * untappable view named after it at the very top, a little in from the left ("Everything" on the home screen).
   */
  private fun readDuet(labels: List<NameLabel>): ScreenName? {
    val has = { desc: String -> labels.any { !it.inList && it.desc == desc } }
    if (has("Close sheet")) return null
    val title = labels.firstOrNull { it.heading && it.tap && clean(it.desc)?.endsWith(CHANNEL) == true }?.desc
    val view = labels.firstOrNull { it.cls == "View" && it.top == 0 && it.left > 0 && !it.tap }?.desc
    val channel = (clean(title)?.removeSuffix(CHANNEL) ?: clean(view))?.takeIf { it != "Everything" }
    if (channel != null) places[DUET] = channel

    if (has("Go back") && has("More")) {
      // The title scrolls away with the thread; its code stands until another thread's title shows.
      val heading = labels.firstOrNull { it.cls == "TextView" && it.heading && it.top >= 0 && it.text != null }?.text
      if (heading != null) duetCode = codeOf(heading)
      duetCode?.let { return ScreenName(it, code = true) }
      return places[DUET]?.let { ScreenName(it) }
    }
    if (channel != null) {
      duetCode = null
      return ScreenName(channel)
    }
    if (has("Claude") && has("Channels")) {
      duetCode = null
      places.remove(DUET)
      return NONE
    }
    return null
  }

  companion object {
    const val CLAUDE = "com.anthropic.claude"
    const val DUET = "com.anthropic.aibo"

    /** The only parts of a contact info page that are looked at. Messages have other ids. */
    val CONTACT_INFO_IDS = listOf(
      "contact_title", "business_title", "contact_info_phone_number", "contact_subtitle", "business_subtitle",
    )
    private val PHONE = Regex("^\\+?[\\d ().\u00a0-]+$")
    private fun isPhone(text: String) = PHONE.matches(text) && text.count { it.isDigit() } >= 8
    private const val CHANNEL = " channel"
    private const val MAX_THREADS = 100

    /** A project opened longer ago than this says nothing about the thread on screen now. */
    private const val FORGET_PLACE_MS = 30L * 60 * 1000
    private const val MAX_NAME_LENGTH = 80
    private val NONE = ScreenName("")

    /** "REC" of "REC-12: Fix it" or "LYR-7 📸 Add it"; an emoji may come first. */
    private val CODE = Regex("^[^\\p{L}\\p{N}]*([A-Z][A-Z0-9]{1,9})-\\d+\\b")

    /** Marks an app can wrap a name in, to keep its reading direction. */
    private val INVISIBLE = Regex("[\\u200b\\u200e\\u200f\\u202a-\\u202e\\u2060\\u2066-\\u2069]")

    fun codeOf(title: String): String? = CODE.find(title)?.groupValues?.get(1)

    private fun clean(name: String?): String? =
      name?.replace(INVISIBLE, "")?.trim()?.take(MAX_NAME_LENGTH)?.takeIf { it.isNotEmpty() }
  }
}
