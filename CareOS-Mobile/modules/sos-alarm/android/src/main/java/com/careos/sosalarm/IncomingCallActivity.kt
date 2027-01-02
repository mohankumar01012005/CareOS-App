package com.careos.sosalarm

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.content.res.ColorStateList
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.graphics.drawable.RoundedBitmapDrawableFactory
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/** Who is calling, with a green and a red button. Plain Android views, so it is there at once, also when the app was closed. */
class IncomingCallActivity : Activity() {
  private var call: CallInfo? = null
  private var face: ImageView? = null
  private val handler = Handler(Looper.getMainLooper())
  private var ringing = false

  /** Closes the screen when the ringing ended by itself, and shows the photo once it is loaded. */
  private val watch = object : Runnable {
    override fun run() {
      val call = call ?: return
      if (CallRingService.current?.call?.callId == call.callId) ringing = true
      else if (ringing || System.currentTimeMillis() > call.until) return finishAndRemoveTask()
      CallRinger.photo?.takeIf { it.first == call.callId && face?.drawable == null }?.let { (_, bitmap) ->
        face?.setImageDrawable(RoundedBitmapDrawableFactory.create(resources, bitmap).apply { isCircular = true })
      }
      handler.postDelayed(this, 250)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    WindowCompat.setDecorFitsSystemWindows(window, false)
    WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = false
    show(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    show(intent)
  }

  private fun show(intent: Intent) {
    val next = CallInfo.from(intent) ?: return finishAndRemoveTask()
    if (call?.callId != next.callId) ringing = false
    call = next
    title = "${next.name}, ${next.about(this)}"
    handler.removeCallbacks(watch)
    if (intent.action == ANSWER) return accept()
    setContentView(layout(next))
    watch.run()
  }

  /** Back does nothing: a wrong touch must not lose the call. Both buttons are on the screen. */
  @Deprecated("Deprecated in Java")
  @Suppress("OVERRIDE_DEPRECATION", "MissingSuperCall")
  override fun onBackPressed() = Unit

  /** Like every phone: a volume button stops the sound, the call can still be taken. */
  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (keyCode != KeyEvent.KEYCODE_VOLUME_DOWN && keyCode != KeyEvent.KEYCODE_VOLUME_UP) return super.onKeyDown(keyCode, event)
    CallRingService.current?.mute()
    return true
  }

  override fun onResume() {
    super.onResume()
    CallRingService.current?.screenShown(true)
  }

  /** Left without an answer, e.g. to look at another app: the box with both buttons comes back. */
  override fun onStop() {
    if (!isFinishing) CallRingService.current?.screenShown(false)
    super.onStop()
  }

  override fun onDestroy() {
    handler.removeCallbacks(watch)
    super.onDestroy()
  }

  private fun decline() {
    call?.let { CallRinger.decline(this, it) }
    finishAndRemoveTask()
  }

  /** The app takes the call. No PIN is asked: the app opens over the lock screen with only the call in it. */
  private fun accept() {
    val call = call ?: return
    handler.removeCallbacks(watch)
    CallRinger.accept(this, call)
    // See SosAlarmActivity: a closed app would come back with its old page and lose the link.
    val fresh = if (SosAlarmModule.appIsOpen()) 0 else Intent.FLAG_ACTIVITY_CLEAR_TASK
    startActivity(Intent(Intent.ACTION_VIEW, call.link("call")).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or fresh))
    finishAndRemoveTask()
  }

  // ---------------------------------------------------------------------------
  // Looks
  // ---------------------------------------------------------------------------

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

  private fun circle(color: Int) = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(color) }

  private fun moves() = Build.VERSION.SDK_INT < Build.VERSION_CODES.O || ValueAnimator.areAnimatorsEnabled()

  private fun beat(view: View, to: Float, time: Long) {
    if (!moves()) return
    for (property in listOf(View.SCALE_X, View.SCALE_Y)) {
      ObjectAnimator.ofFloat(view, property, 1f, to).apply {
        duration = time
        repeatCount = ValueAnimator.INFINITE
        repeatMode = ValueAnimator.REVERSE
        start()
      }
    }
  }

  private fun layout(call: CallInfo): View {
    val size = dp(144)
    val halo = View(this).apply { background = circle(0x26FFFFFF) }
    val initials = text(initials(call.name), 48f, bold = true).apply { background = circle(0xFF0B5044.toInt()) }
    face = ImageView(this).apply { scaleType = ImageView.ScaleType.CENTER_CROP }
    beat(halo, 1.18f, 900)
    val picture = FrameLayout(this).apply {
      clipChildren = false
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
      addView(halo, FrameLayout.LayoutParams(size + dp(24), size + dp(24), Gravity.CENTER))
      addView(initials, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
      addView(face, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
    }
    val top = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      clipChildren = false
      addView(text("CareOS · ${call.kind(this@IncomingCallActivity)}", 18f).apply { alpha = 0.85f }, wide(24))
      addView(picture, LinearLayout.LayoutParams(dp(208), dp(208)).apply { bottomMargin = dp(16) })
      addView(text(call.name, 34f, bold = true).apply { maxLines = 2 }, wide(8))
      if (call.everyone) addView(text(call.about(this@IncomingCallActivity), 20f), wide(0))
    }
    val accept = action(if (call.video) R.drawable.careos_video else R.drawable.careos_call, CallRinger.GREEN, SosTexts.get(this, "callAccept", "Accept")) { accept() }
    beat(accept.getChildAt(0), 1.08f, 500)
    val buttons = LinearLayout(this).apply {
      clipChildren = false
      val half = { LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f) }
      addView(action(R.drawable.careos_call_end, SosAlarmActivity.RED, SosTexts.get(this@IncomingCallActivity, "callDecline", "Decline")) { decline() }, half())
      addView(accept, half())
    }
    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      clipChildren = false
      background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(0xFF0F6B5C.toInt(), 0xFF082F29.toInt()))
      addView(top, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
      addView(buttons, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
      ViewCompat.setOnApplyWindowInsetsListener(this) { view, insets ->
        val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
        view.setPadding(dp(20) + bars.left, dp(24) + bars.top, dp(20) + bars.right, dp(40) + bars.bottom)
        insets
      }
    }
  }

  private fun wide(bottom: Int) = LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { bottomMargin = dp(bottom) }

  private fun initials(name: String) =
    name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }.take(2).joinToString("") { it.substring(0, it.offsetByCodePoints(0, 1)) }.uppercase()

  private fun text(value: String, size: Float, bold: Boolean = false) = TextView(this).apply {
    text = value
    textSize = size
    setTextColor(Color.WHITE)
    gravity = Gravity.CENTER
    if (bold) setTypeface(typeface, Typeface.BOLD)
  }

  /** Round button with its word below; the word can be tapped too. */
  private fun action(icon: Int, color: Int, label: String, onPress: () -> Unit) = LinearLayout(this).apply {
    orientation = LinearLayout.VERTICAL
    gravity = Gravity.CENTER_HORIZONTAL
    clipChildren = false
    contentDescription = label
    isFocusable = true
    setOnClickListener { onPress() }
    val round = ImageView(context).apply {
      setImageResource(icon)
      background = RippleDrawable(ColorStateList.valueOf(0x40FFFFFF), circle(color), null)
      setPadding(dp(22), dp(22), dp(22), dp(22))
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    addView(round, LinearLayout.LayoutParams(dp(84), dp(84)).apply { bottomMargin = dp(12) })
    addView(text(label, 20f, bold = true).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }, wide(0))
  }

  companion object {
    const val SHOW = "com.careos.sosalarm.CALL_SHOW"
    const val ANSWER = "com.careos.sosalarm.CALL_ANSWER"
  }
}
