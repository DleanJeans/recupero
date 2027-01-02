package expo.modules.appusage

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.TextView

/**
 * The dim clock: black, with a faint countdown at the lowest brightness, so an OLED screen barely lights.
 * The run counts it as screen off; a tap or leaving it counts as looking at the phone again.
 */
class GuidedDimActivity : Activity() {
  private val handler = Handler(Looper.getMainLooper())
  private lateinit var content: View
  private lateinit var clock: TextView
  private var ticks = 0

  private val tick = object : Runnable {
    override fun run() {
      val service = GuidedRoutineService.instance
      if (service == null || !service.dimming) {
        finish()
        return
      }
      clock.text = service.dimLabel()
      // Move now and then so the digits don't burn in
      if (ticks++ % 30 == 0) {
        content.translationX = GuidedViews.dp(this@GuidedDimActivity, (-24..24).random()).toFloat()
        content.translationY = GuidedViews.dp(this@GuidedDimActivity, (-60..60).random()).toFloat()
      }
      handler.postDelayed(this, 1000)
    }
  }

  /** Stopped with the screen still on: the dim clock was left. The power button stops it too, and doesn't count. */
  private val left = Runnable {
    if ((getSystemService(Context.POWER_SERVICE) as PowerManager).isInteractive) {
      GuidedRoutineService.instance?.leaveDim()
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (GuidedRoutineService.instance?.dimming != true) {
      finish()
      return
    }
    current = this
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    window.attributes = window.attributes.apply { screenBrightness = 0.01f }

    val column = GuidedViews.column(this)
    clock = GuidedViews.text(this, "", 56f, Color.parseColor("#707070"))
    GuidedViews.add(column, clock, 0)
    GuidedViews.add(column, GuidedViews.text(this, "Tap to leave", 13f, Color.parseColor("#3A3A3A")), 8)
    content = column
    val root = FrameLayout(this).apply {
      setBackgroundColor(Color.BLACK)
      addView(
        column,
        FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER),
      )
      setOnClickListener {
        GuidedRoutineService.instance?.leaveDim()
        finish()
      }
    }
    setContentView(root)
    hideBars()
  }

  private fun hideBars() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      window.insetsController?.let {
        it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        it.hide(WindowInsets.Type.systemBars())
      }
    } else {
      @Suppress("DEPRECATION")
      window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
        View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
    }
  }

  override fun onStart() {
    super.onStart()
    handler.removeCallbacks(left)
    if (current === this) handler.post(tick)
  }

  override fun onStop() {
    handler.removeCallbacks(tick)
    if (current === this) handler.postDelayed(left, 600)
    super.onStop()
  }

  override fun onDestroy() {
    if (current === this) current = null
    super.onDestroy()
  }

  companion object {
    var current: GuidedDimActivity? = null
      private set
  }
}
