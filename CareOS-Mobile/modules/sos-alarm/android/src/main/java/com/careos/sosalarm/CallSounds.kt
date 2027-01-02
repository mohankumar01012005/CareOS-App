package com.careos.sosalarm

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.PowerManager
import android.view.WindowManager

/** What the caller hears before somebody answers, and the screen that goes dark at the ear. */
object CallSounds {
  private var tone: ToneGenerator? = null
  private var ear: PowerManager.WakeLock? = null

  /** "ringback" until it is stopped, "busy" and "end" for a moment, anything else is silence. */
  @Synchronized
  fun play(name: String) {
    tone?.runCatching { stopTone(); release() }
    tone = null
    val (kind, length) = when (name) {
      "ringback" -> ToneGenerator.TONE_SUP_RINGTONE to -1
      "busy" -> ToneGenerator.TONE_SUP_BUSY to 2_000
      "end" -> ToneGenerator.TONE_PROP_PROMPT to 300
      else -> return
    }
    // Some phones have no free tone generator: then it is silent.
    tone = runCatching { ToneGenerator(AudioManager.STREAM_VOICE_CALL, 70).apply { startTone(kind, length) } }.getOrNull()
  }

  /** On: the screen goes dark while the phone is held to the ear, so the cheek presses nothing. */
  @Synchronized
  fun atEar(context: Context, on: Boolean) {
    val power = context.getSystemService(PowerManager::class.java)
    if (on && ear == null && power.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) {
      @Suppress("WakelockTimeout") // ends with the call
      ear = power.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "careos:ear").apply { acquire() }
    } else if (!on) {
      ear?.let { if (it.isHeld) it.release(PowerManager.RELEASE_FLAG_WAIT_FOR_NO_PROXIMITY) }
      ear = null
    }
  }

  /** While there is a picture to look at. */
  fun keepScreenOn(on: Boolean) {
    val activity = SosAlarmModule.activity() ?: return
    activity.runOnUiThread {
      val flag = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
      if (on) activity.window.addFlags(flag) else activity.window.clearFlags(flag)
    }
  }

  fun isLocked(context: Context) = context.getSystemService(KeyguardManager::class.java).isKeyguardLocked

  /** The app over the lock screen, only for a call that was taken there. */
  @Suppress("DEPRECATION")
  fun overLockScreen(activity: Activity, on: Boolean) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      activity.setShowWhenLocked(on)
      activity.setTurnScreenOn(on)
    } else {
      val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
      if (on) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
    }
  }
}
