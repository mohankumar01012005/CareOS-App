package com.careos.sosalarm

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * While talking: keeps microphone and camera working when another app is opened or the screen is off, and shows the
 * running call at the top with "Hang up". The call itself runs in the app (src/features/calls).
 */
class CallService : Service() {
  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == HANG_UP) {
      hangUp()
      return START_NOT_STICKY
    }
    val call = CallInfo.from(intent)
    if (call == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    current = this
    val since = intent!!.getLongExtra(SINCE, 0)
    try {
      ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(this, call, since), types(call.video))
    } catch (error: Exception) {
      // The camera cannot be added while another app is on the screen; the microphone goes on.
      Log.w(TAG, "Not allowed with the camera", error)
      runCatching { ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(this, call, since), types(false)) }
        .onFailure { Log.w(TAG, "Call runs only while the app is open", it); stopSelf() }
    }
    return START_NOT_STICKY
  }

  private fun types(video: Boolean): Int {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return 0
    var types = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
    if (video && ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
      types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
    }
    return types
  }

  /** The app hangs up, which also tells the others. If it does not (it is gone), nothing is left behind here. */
  private fun hangUp() {
    SosAlarmModule.hangUp()
    Handler(Looper.getMainLooper()).postDelayed({ stopSelf() }, 3_000)
  }

  /** Swiped away from the recent apps: that ends the call. */
  override fun onTaskRemoved(rootIntent: Intent?) = hangUp()

  override fun onDestroy() {
    if (current === this) current = null
    super.onDestroy()
  }

  companion object {
    private const val TAG = "CareOS-Call"
    private const val HANG_UP = "com.careos.sosalarm.CALL_HANG_UP"
    private const val SINCE = "since"
    private const val NOTIFICATION_ID = 505115
    private const val CHANNEL = "calls_ongoing"
    private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    /** The service while there is a call. */
    @Volatile
    var current: CallService? = null
      private set

    /** Also to change what it shows. `since`: when the other person answered, 0 = not yet. */
    fun start(context: Context, call: CallInfo, since: Long) {
      try {
        ContextCompat.startForegroundService(context, call.putInto(Intent(context, CallService::class.java)).putExtra(SINCE, since))
      } catch (error: Exception) {
        Log.w(TAG, "Service not allowed to start", error)
      }
    }

    fun stop(context: Context) {
      context.stopService(Intent(context, CallService::class.java))
    }

    @SuppressLint("DiscouragedApi")
    private fun notification(context: Context, call: CallInfo, since: Long): Notification {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(
          NotificationChannel(CHANNEL, SosTexts.get(context, "callOngoing", "Call going on"), NotificationManager.IMPORTANCE_LOW)
        )
      }
      val hangUp = PendingIntent.getService(context, 21, Intent(context, CallService::class.java).setAction(HANG_UP), FLAGS)
      val open = PendingIntent.getActivity(
        context, 22, Intent(Intent.ACTION_VIEW, call.link("ongoing")).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FLAGS
      )
      return NotificationCompat.Builder(context, CHANNEL)
        .setSmallIcon(R.drawable.careos_call)
        .setContentTitle(call.name)
        .setContentText(call.kind(context))
        .setCategory(NotificationCompat.CATEGORY_CALL)
        .setOngoing(true)
        .setSilent(true)
        .setContentIntent(open)
        .setStyle(NotificationCompat.CallStyle.forOngoingCall(CallRinger.person(call), hangUp).setIsVideo(call.video))
        .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
        .apply { if (since > 0) setUsesChronometer(true).setShowWhen(true).setWhen(since) else setShowWhen(false) }
        .build()
    }
  }
}
