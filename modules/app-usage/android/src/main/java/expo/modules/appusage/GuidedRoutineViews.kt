package expo.modules.appusage

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView

/** The few views the guided routine draws itself: over other apps and on the alarm screen. */
object GuidedViews {
  val ACCENT = Color.parseColor("#FBBF24")
  val DARK = Color.parseColor("#121212")
  val CARD = Color.parseColor("#1E1E1E")
  val CHIP = Color.parseColor("#2A2A2A")
  val MUTED = Color.parseColor("#AAAAAA")

  fun dp(context: Context, value: Int): Int = (value * context.resources.displayMetrics.density).toInt()

  fun rounded(context: Context, color: Int, radius: Int): GradientDrawable = GradientDrawable().apply {
    setColor(color)
    cornerRadius = dp(context, radius).toFloat()
  }

  fun text(context: Context, value: String, size: Float, color: Int = Color.WHITE, bold: Boolean = false) =
    TextView(context).apply {
      text = value
      textSize = size
      setTextColor(color)
      gravity = Gravity.CENTER
      if (bold) typeface = Typeface.DEFAULT_BOLD
    }

  fun button(context: Context, label: String, primary: Boolean, onClick: () -> Unit) =
    text(context, label, 16f, if (primary) DARK else Color.WHITE, true).apply {
      background = rounded(context, if (primary) ACCENT else CHIP, 24)
      setPadding(dp(context, 20), dp(context, 13), dp(context, 20), dp(context, 13))
      setOnClickListener { onClick() }
    }

  fun column(context: Context) = LinearLayout(context).apply {
    orientation = LinearLayout.VERTICAL
    gravity = Gravity.CENTER
  }

  fun add(parent: LinearLayout, child: View, top: Int, fill: Boolean = false) {
    val width = if (fill) LinearLayout.LayoutParams.MATCH_PARENT else LinearLayout.LayoutParams.WRAP_CONTENT
    parent.addView(
      child,
      LinearLayout.LayoutParams(width, LinearLayout.LayoutParams.WRAP_CONTENT).also {
        it.topMargin = dp(parent.context, top)
      },
    )
  }

  /** "25:00", "1:05:00". */
  fun clock(ms: Long): String {
    val total = (Math.max(0L, ms) + 999) / 1000
    val hours = total / 3600
    val minutes = (total % 3600) / 60
    val seconds = (total % 60).toString().padStart(2, '0')
    return if (hours > 0) "$hours:${minutes.toString().padStart(2, '0')}:$seconds" else "$minutes:$seconds"
  }
}
