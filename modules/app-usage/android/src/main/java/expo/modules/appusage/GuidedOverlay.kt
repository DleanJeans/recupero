package expo.modules.appusage

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView

/**
 * The windows a guided run draws over other apps: the floating countdown, the bring-back card and the
 * "Brought you back" note. Needs "Display over other apps".
 */
class GuidedOverlay(private val context: Context) {
  private val windows = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private val handler = Handler(Looper.getMainLooper())

  private var pill: LinearLayout? = null
  private var pillText: TextView? = null
  private var pillActions: LinearLayout? = null
  private var pillParams: WindowManager.LayoutParams? = null
  private var pillY = GuidedViews.dp(context, 48)
  private var refill: ValueAnimator? = null

  private var card: View? = null
  /** What the open card is about, so the same app or site doesn't rebuild it. */
  var cardFor: String? = null
    private set
  private var countdown: Runnable? = null

  private var note: View? = null
  private val hideNote = Runnable { dismissNote() }

  private fun params(width: Int, height: Int, extraFlags: Int = 0) = WindowManager.LayoutParams(
    width,
    height,
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE
    },
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or extraFlags,
    PixelFormat.TRANSLUCENT,
  )

  private fun attach(view: View, layout: WindowManager.LayoutParams): Boolean {
    if (!Settings.canDrawOverlays(context)) return false
    return try {
      windows.addView(view, layout)
      true
    } catch (error: Exception) {
      Log.w("RecuperoGuided", "Could not draw over apps", error)
      false
    }
  }

  private fun detach(view: View?) {
    if (view == null) return
    try {
      windows.removeView(view)
    } catch (_: Exception) {
      // Already gone.
    }
  }

  // ── Floating countdown ──

  /** [main] is a button always on the pill; [actions] are label to click pairs, shown after a tap on it. */
  @SuppressLint("ClickableViewAccessibility")
  fun showPill(label: String, main: Pair<String, () -> Unit>?, actions: List<Pair<String, () -> Unit>>) {
    if (pill != null) {
      if (refill == null) pillText?.text = label
      return
    }
    val root = GuidedViews.column(context).apply {
      background = GuidedViews.rounded(context, GuidedViews.CARD, 22)
      setPadding(GuidedViews.dp(context, 14), GuidedViews.dp(context, 10), GuidedViews.dp(context, 14), GuidedViews.dp(context, 10))
    }
    val text = GuidedViews.text(context, label, 14f, bold = true)
    root.addView(text)
    if (main != null) GuidedViews.add(root, GuidedViews.button(context, main.first, false, main.second), 8)
    val row = LinearLayout(context).apply { visibility = View.GONE }
    for ((name, click) in actions) {
      val button = GuidedViews.button(context, name, false) {
        row.visibility = View.GONE
        click()
      }
      row.addView(
        button,
        LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).also {
          it.leftMargin = GuidedViews.dp(context, 4)
          it.rightMargin = GuidedViews.dp(context, 4)
        },
      )
    }
    GuidedViews.add(root, row, 8)

    val layout = params(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT).apply {
      gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
      y = pillY
    }
    var downY = 0f
    var startY = 0
    var moved = false
    text.setOnTouchListener { _, event ->
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          downY = event.rawY
          startY = layout.y
          moved = false
        }
        MotionEvent.ACTION_MOVE -> {
          val dy = event.rawY - downY
          if (moved || Math.abs(dy) > GuidedViews.dp(context, 6)) {
            moved = true
            layout.y = Math.max(0, startY + dy.toInt())
            pillY = layout.y
            try { windows.updateViewLayout(root, layout) } catch (_: Exception) {}
          }
        }
        MotionEvent.ACTION_UP -> if (!moved) row.visibility = if (row.visibility == View.VISIBLE) View.GONE else View.VISIBLE
      }
      true
    }
    if (!attach(root, layout)) return
    pill = root
    pillText = text
    pillActions = row
    pillParams = layout
  }

  /** The screen came back on: the count runs back up to its full length. */
  fun animateRefill(fromMs: Long, toMs: Long, label: (Long) -> String) {
    val text = pillText ?: return
    refill?.cancel()
    text.text = label(fromMs)
    val animator = ValueAnimator.ofFloat(0f, 1f)
    refill = animator
    animator.duration = 900
    animator.startDelay = 500
    animator.addUpdateListener {
      val share = it.animatedValue as Float
      text.text = label(fromMs + ((toMs - fromMs) * share).toLong())
      if (share >= 1f) refill = null
    }
    animator.start()
  }

  fun hidePill() {
    refill?.cancel()
    refill = null
    detach(pill)
    pill = null
    pillText = null
    pillActions = null
    pillParams = null
  }

  // ── Bring-back card ──

  /** A full-screen card over the app. With [seconds] above 0 it goes back by itself. */
  fun showCard(
    target: String,
    title: String,
    body: String,
    note: String,
    seconds: Int,
    backLabel: String,
    onBack: () -> Unit,
    onStay: () -> Unit,
    onEnd: () -> Unit,
  ) {
    dismissCard()
    dismissNote()
    val root = GuidedViews.column(context).apply {
      setBackgroundColor(GuidedViews.DARK)
      val side = GuidedViews.dp(context, 28)
      setPadding(side, side, side, side)
      isClickable = true
    }
    var count: TextView? = null
    if (seconds > 0) {
      val circle = GuidedViews.text(context, seconds.toString(), 40f, GuidedViews.ACCENT, true).apply {
        background = GuidedViews.rounded(context, GuidedViews.CHIP, 55)
      }
      root.addView(circle, LinearLayout.LayoutParams(GuidedViews.dp(context, 110), GuidedViews.dp(context, 110)))
      count = circle
    }
    GuidedViews.add(root, GuidedViews.text(context, title, 22f, bold = true), 20)
    GuidedViews.add(root, GuidedViews.text(context, body, 15f, GuidedViews.MUTED), 8)
    if (note.isNotEmpty()) GuidedViews.add(root, GuidedViews.text(context, note, 16f), 24)
    GuidedViews.add(root, GuidedViews.button(context, backLabel, true, onBack), 32, fill = true)
    GuidedViews.add(root, GuidedViews.button(context, "Stay 2 min", false, onStay), 10, fill = true)
    GuidedViews.add(root, GuidedViews.button(context, "End", false, onEnd), 10, fill = true)

    val layout = params(
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.MATCH_PARENT,
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
    )
    if (!attach(root, layout)) {
      // Nothing to show the choice on, so go back right away.
      onBack()
      return
    }
    card = root
    cardFor = target
    val label = count ?: return
    var left = seconds
    val tick = object : Runnable {
      override fun run() {
        left -= 1
        if (left <= 0) {
          onBack()
          return
        }
        label.text = left.toString()
        handler.postDelayed(this, 1000)
      }
    }
    countdown = tick
    handler.postDelayed(tick, 1000)
  }

  fun dismissCard() {
    countdown?.let { handler.removeCallbacks(it) }
    countdown = null
    detach(card)
    card = null
    cardFor = null
  }

  // ── "Brought you back" ──

  fun showNote(message: String, onEnd: () -> Unit) {
    dismissNote()
    val root = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      background = GuidedViews.rounded(context, GuidedViews.CARD, 24)
      val side = GuidedViews.dp(context, 14)
      setPadding(side, GuidedViews.dp(context, 8), GuidedViews.dp(context, 8), GuidedViews.dp(context, 8))
    }
    root.addView(GuidedViews.text(context, message, 14f))
    root.addView(
      GuidedViews.button(context, "End", false) {
        dismissNote()
        onEnd()
      },
      LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).also {
        it.leftMargin = GuidedViews.dp(context, 12)
      },
    )
    val layout = params(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT).apply {
      gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
      y = GuidedViews.dp(context, 96)
    }
    if (!attach(root, layout)) return
    note = root
    handler.postDelayed(hideNote, 4000)
  }

  fun dismissNote() {
    handler.removeCallbacks(hideNote)
    detach(note)
    note = null
  }

  fun removeAll() {
    hidePill()
    dismissCard()
    dismissNote()
  }
}
