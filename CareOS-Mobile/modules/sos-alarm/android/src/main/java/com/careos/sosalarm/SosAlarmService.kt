package com.careos.sosalarm

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.util.Log
import androidx.core.app.ServiceCompat

/** Rings and vibrates without a break for two minutes, or until somebody acts. Keeps going when the app is closed. */
class SosAlarmService : Service() {
  var alert: SosAlert? = null
    private set

  private val handler = Handler(Looper.getMainLooper())
  private val timeUp = Runnable { SosAlarm.end(this, keepNote = alert) }
  private var player: MediaPlayer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var focus: AudioFocusRequest? = null
  private val audio by lazy { getSystemService(AudioManager::class.java) }

  private val alarmSound = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_ALARM)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val next = SosAlert.from(intent)
    if (intent?.action != RING || next == null) {
      // "Stop ringing" under the notification. The alarm may also be ringing without this service.
      SosAlarm.end(this, keepNote = next ?: alert)
      stopSelf()
      return START_NOT_STICKY
    }
    alert = next
    current = this
    try {
      val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0
      ServiceCompat.startForeground(this, SosAlarm.NOTIFICATION_ID, SosAlarm.ringingNotification(this, next), type)
    } catch (error: Exception) {
      Log.w(TAG, "Not allowed in the foreground, the notification rings by itself", error)
      silence()
      SosAlarm.ringWithoutService(this, next)
      return START_NOT_STICKY
    }
    startRinging()
    SosAlarm.showScreen(this, next)
    return START_NOT_STICKY
  }

  private fun startRinging() {
    stopRinging() // a second SOS starts the two minutes again
    wakeLock = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "careos:sos")
      .apply { acquire(SosAlarm.RING_MS + 5_000) }
    handler.postDelayed(timeUp, SosAlarm.RING_MS)
    vibrate()
    // Somebody on a phone call feels it and sees it, but it does not ring into their ear.
    if (audio.mode != AudioManager.MODE_IN_CALL && audio.mode != AudioManager.MODE_IN_COMMUNICATION) play()
  }

  @Suppress("DEPRECATION")
  private fun vibrate() {
    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> vibrator.vibrate(
        VibrationEffect.createWaveform(SosAlarm.VIBRATION, 0),
        VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM)
      )
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ->
        vibrator.vibrate(VibrationEffect.createWaveform(SosAlarm.VIBRATION, 0), alarmSound)
      else -> vibrator.vibrate(SosAlarm.VIBRATION, 0, alarmSound)
    }
  }

  private fun play() {
    // Music and videos pause while it rings.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(alarmSound).build()
        .also { audio.requestAudioFocus(it) }
    }
    // The phone's alarm sound; some phones have none, then ours.
    val sounds = listOfNotNull(
      RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM),
      Uri.parse("android.resource://$packageName/raw/reminder_long"),
      RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    )
    for (sound in sounds) {
      val next = MediaPlayer()
      try {
        next.setAudioAttributes(alarmSound)
        next.setDataSource(this, sound)
        next.isLooping = true
        next.prepare()
        next.start()
        player = next
        return
      } catch (error: Exception) {
        Log.w(TAG, "Cannot play $sound", error)
        next.release()
      }
    }
  }

  private fun stopRinging() {
    handler.removeCallbacks(timeUp)
    player?.runCatching { stop() }
    player?.release()
    player = null
    @Suppress("DEPRECATION")
    (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).cancel()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) focus?.let { audio.abandonAudioFocusRequest(it) }
    focus = null
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  /** Called by SosAlarm.end, which also takes care of the notification. */
  fun silence() {
    stopRinging()
    current = null
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    stopRinging()
    if (current === this) current = null
    super.onDestroy()
  }

  companion object {
    const val RING = "com.careos.sosalarm.RING"
    const val STOP = "com.careos.sosalarm.STOP"
    private const val TAG = "CareOS-SOS"

    /** The service while it rings. */
    @Volatile
    var current: SosAlarmService? = null
      private set
  }
}
