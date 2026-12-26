package com.careos.sosalarm

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/**
 * The red screen of the alarm. Made with plain Android views and not in React Native: it has to be there at once,
 * also when the app was closed, and it must not need a login or internet.
 */
class SosAlarmActivity : Activity() {
  private var alert: SosAlert? = null
  private val handler = Handler(Looper.getMainLooper())

  /** Closes the screen when the ringing ended by itself: two minutes over, stopped elsewhere, or the SOS is over. */
  private var ringing = false
  private val watch = object : Runnable {
    override fun run() {
      if (SosAlarmService.current != null) ringing = true
      else if (ringing) return finishAndRemoveTask()
      handler.postDelayed(this, 300)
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
    val next = SosAlert.from(intent) ?: return finishAndRemoveTask()
    alert = next
    title = next.title
    setContentView(layout(next))
    handler.removeCallbacks(watch)
    if (intent.action == OPEN) open() else watch.run()
  }

  /** Back does nothing: a wrong touch must not hide an emergency. Both buttons are on the screen. */
  @Deprecated("Deprecated in Java")
  @Suppress("OVERRIDE_DEPRECATION", "MissingSuperCall")
  override fun onBackPressed() = Unit

  override fun onResume() {
    super.onResume()
    if (!isFinishing) alert?.let { SosAlarm.screenVisible(this, it) }
  }

  override fun onDestroy() {
    handler.removeCallbacks(watch)
    super.onDestroy()
  }

  private fun stop() {
    SosAlarm.end(this, keepNote = alert)
    finishAndRemoveTask()
  }

  /** Silent at once; then the phone asks for its PIN if it is locked, and the page of this SOS opens. */
  private fun open() {
    val alert = alert ?: return
    handler.removeCallbacks(watch)
    SosAlarm.end(this, keepNote = alert)
    val keyguard = getSystemService(KeyguardManager::class.java)
    if (!keyguard.isKeyguardLocked || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return openApp(alert)
    keyguard.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
      override fun onDismissSucceeded() = openApp(alert)
    })
  }

  private fun openApp(alert: SosAlert) {
    // Android may have closed the app but kept its place in the recent apps. It would then come back with its old page
    // and lose the link, so it starts fresh.
    val fresh = if (SosAlarmModule.appIsOpen()) 0 else Intent.FLAG_ACTIVITY_CLEAR_TASK
    startActivity(
      Intent(Intent.ACTION_VIEW, alert.link()).setPackage(packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or fresh)
    )
    getSystemService(android.app.NotificationManager::class.java).cancel(SosAlarm.NOTIFICATION_ID)
    finishAndRemoveTask()
  }

  // ---------------------------------------------------------------------------
  // Looks
  // ---------------------------------------------------------------------------

  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

  private fun layout(alert: SosAlert): View {
    val sign = text("SOS", 56f, bold = true).apply {
      setTextColor(RED)
      gravity = Gravity.CENTER
      background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.WHITE) }
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    // Stands still on phones set to fewer animations.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || ValueAnimator.areAnimatorsEnabled()) {
      for (property in listOf(View.SCALE_X, View.SCALE_Y)) {
        ObjectAnimator.ofFloat(sign, property, 1f, 1.1f).apply {
          duration = 500
          repeatCount = ValueAnimator.INFINITE
          repeatMode = ValueAnimator.REVERSE
          start()
        }
      }
    }

    val message = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      clipChildren = false
      clipToPadding = false
      setPadding(0, dp(24), 0, dp(24))
      addView(sign, LinearLayout.LayoutParams(dp(180), dp(180)).apply { bottomMargin = dp(32) })
      addView(text(alert.title.removePrefix("🆘").trim(), 28f, bold = true), LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { bottomMargin = dp(12) })
      addView(text(alert.text, 22f), LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    }
    val scroll = ScrollView(this).apply {
      isFillViewport = true
      // No grey box around the text on phones used with a keyboard.
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) defaultFocusHighlightEnabled = false
      addView(message)
    }

    return LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(RED)
      addView(scroll, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
      addView(
        button(SosTexts.open(this@SosAlarmActivity), RED, Color.WHITE, 22f) { open() },
        LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { bottomMargin = dp(12) }
      )
      addView(button(SosTexts.stop(this@SosAlarmActivity), Color.WHITE, Color.TRANSPARENT, 20f) { stop() })
      ViewCompat.setOnApplyWindowInsetsListener(this) { view, insets ->
        val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
        view.setPadding(dp(24) + bars.left, dp(16) + bars.top, dp(24) + bars.right, dp(24) + bars.bottom)
        insets
      }
    }
  }

  private fun text(value: String, size: Float, bold: Boolean = false) = TextView(this).apply {
    text = value
    textSize = size
    setTextColor(Color.WHITE)
    gravity = Gravity.CENTER
    if (bold) setTypeface(typeface, Typeface.BOLD)
  }

  private fun button(label: String, color: Int, fill: Int, size: Float, onPress: () -> Unit) = Button(this).apply {
    text = label
    textSize = size
    isAllCaps = false
    setTextColor(color)
    setTypeface(typeface, Typeface.BOLD)
    minimumHeight = dp(72)
    setPadding(dp(16), dp(12), dp(16), dp(12))
    stateListAnimator = null
    background = GradientDrawable().apply {
      cornerRadius = dp(36).toFloat()
      setColor(fill)
      setStroke(dp(2), Color.WHITE)
    }
    setOnClickListener { onPress() }
  }

  companion object {
    const val SHOW = "com.careos.sosalarm.SHOW"
    const val OPEN = "com.careos.sosalarm.OPEN"
    /** `danger` of the light theme (src/constants/theme.ts). */
    val RED: Int = Color.parseColor("#C0392B")
  }
}
