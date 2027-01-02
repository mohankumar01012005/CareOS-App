package com.careos.sosalarm

import android.app.NotificationManager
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
import kotlin.concurrent.thread

/** Plays the phone's own ringtone while a call comes in, as loud or silent as the phone is set. Keeps going when the app is closed. */
class CallRingService : Service() {
  var call: CallInfo? = null
    private set

  private val handler = Handler(Looper.getMainLooper())
  private val timeUp = Runnable { call?.let { CallRinger.over(this, it.callId, missed = it) } }
  private var player: MediaPlayer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var focus: AudioFocusRequest? = null
  private val audio by lazy { getSystemService(AudioManager::class.java) }
  private val ringtone = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val next = CallInfo.from(intent)
    if (intent?.action != RING || next == null) {
      next?.let { CallRinger.decline(this, it) }
      if (call == null) stopSelf()
      return START_NOT_STICKY
    }
    call = next
    current = this
    try {
      val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK else 0
      ServiceCompat.startForeground(this, CallRinger.NOTIFICATION_ID, CallRinger.incomingNotification(this, next), type)
    } catch (error: Exception) {
      Log.w(TAG, "Not allowed in the foreground, the notification rings by itself", error)
      stop()
      CallRinger.ringWithoutService(this, next)
      return START_NOT_STICKY
    }
    startRinging(next)
    CallRinger.showScreen(this, next)
    return START_NOT_STICKY
  }

  private fun startRinging(call: CallInfo) {
    quiet()
    val left = (call.until - System.currentTimeMillis()).coerceIn(1_000, 90_000)
    wakeLock = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "careos:call")
      .apply { acquire(left + 5_000) }
    handler.postDelayed(timeUp, left)
    askServer(call)
    // An SOS is more important, and nobody wants a ringtone in the ear during a phone call.
    val talking = audio.mode == AudioManager.MODE_IN_CALL || audio.mode == AudioManager.MODE_IN_COMMUNICATION
    if (SosAlarmService.current != null) return
    if (audio.ringerMode != AudioManager.RINGER_MODE_SILENT) vibrate()
    if (audio.ringerMode == AudioManager.RINGER_MODE_NORMAL && !talking) play()
  }

  /** Tells the caller that it rings here, and notices when it is over even if that push never comes. */
  private fun askServer(call: CallInfo) {
    val app = applicationContext
    thread(name = "careos-call") {
      while (current === this && this.call?.callId == call.callId) {
        try {
          val answer = CallRinger.tell(app, call, "ringing")
          if (answer != null && !answer.optBoolean("ringing")) {
            handler.post {
              if (this.call?.callId == call.callId) CallRinger.over(app, call.callId, call.takeIf { answer.optBoolean("missed") })
            }
            return@thread
          }
          answer?.optString("photo")?.let { CallRinger.loadPhoto(app, call, it) }
          Thread.sleep(ASK_EVERY_MS)
        } catch (error: Exception) {
          Log.w(TAG, "Asking the server failed", error)
          Thread.sleep(ASK_EVERY_MS)
        }
      }
    }
  }

  @Suppress("DEPRECATION")
  private fun vibrate() {
    val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU -> vibrator.vibrate(
        VibrationEffect.createWaveform(CallRinger.VIBRATION, 0), VibrationAttributes.createForUsage(VibrationAttributes.USAGE_RINGTONE)
      )
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O -> vibrator.vibrate(VibrationEffect.createWaveform(CallRinger.VIBRATION, 0), ringtone)
      else -> vibrator.vibrate(CallRinger.VIBRATION, 0, ringtone)
    }
  }

  private fun play() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(ringtone).build()
        .also { audio.requestAudioFocus(it) }
    }
    val chosen = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_RINGTONE)
    // The person's ringtone; if it cannot be played (e.g. on a memory card that is gone), one of ours.
    val sounds = listOfNotNull(chosen, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), Uri.parse("android.resource://$packageName/raw/reminder_bell"))
    for (sound in sounds) {
      val next = MediaPlayer()
      try {
        next.setAudioAttributes(ringtone)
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

  /** While the ringing screen is open, the notification waits in the list: its box would cover the name of the caller. */
  fun screenShown(shown: Boolean) {
    val call = call ?: return
    getSystemService(NotificationManager::class.java)
      .notify(CallRinger.NOTIFICATION_ID, CallRinger.incomingNotification(this, call, quiet = shown))
  }

  /** Only the sound and vibration: a volume button was pressed, or an SOS came in. The call can still be taken. */
  fun mute() {
    player?.runCatching { stop() }
    player?.release()
    player = null
    @Suppress("DEPRECATION")
    (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator).cancel()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) focus?.let { audio.abandonAudioFocusRequest(it) }
    focus = null
  }

  private fun quiet() {
    handler.removeCallbacks(timeUp)
    mute()
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  /** Called by CallRinger.silence, which also takes care of the notification. */
  fun stop() {
    quiet()
    call = null
    if (current === this) current = null
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    quiet()
    if (current === this) current = null
    super.onDestroy()
  }

  companion object {
    const val RING = "com.careos.sosalarm.CALL_RING"
    const val DECLINE = "com.careos.sosalarm.CALL_DECLINE"
    private const val TAG = "CareOS-Call"
    private const val ASK_EVERY_MS = 4_000L

    /** The service while a call rings. */
    @Volatile
    var current: CallRingService? = null
      private set
  }
}
