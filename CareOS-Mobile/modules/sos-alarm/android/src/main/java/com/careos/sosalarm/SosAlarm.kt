package com.careos.sosalarm

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/** Starting and ending the alarm, and its notifications. */
object SosAlarm {
  const val RING_MS = 2 * 60 * 1000L
  const val NOTIFICATION_ID = 505112
  val VIBRATION = longArrayOf(0, 1000, 250)

  private const val TAG = "CareOS-SOS"
  /** Silent: the service makes the sound, so opening the notification shade does not stop it. */
  private const val CHANNEL = "sos_alarm"
  /** Without a box at the top, once the red screen is there. */
  private const val CHANNEL_BEHIND = "sos_alarm_behind"
  /** Rings by itself, for when Android does not let the service start. */
  private const val CHANNEL_RINGS = "sos_alarm_rings"

  /** Returns true when the phone is ringing. */
  fun ring(context: Context, alert: SosAlert): Boolean {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return false
    createChannels(context, manager)
    CallRingService.current?.mute()
    try {
      val start = alert.putInto(Intent(context, SosAlarmService::class.java).setAction(SosAlarmService.RING))
      ContextCompat.startForegroundService(context, start)
    } catch (error: Exception) {
      Log.w(TAG, "Service not allowed to start, the notification rings by itself", error)
      ringWithoutService(context, alert)
    }
    return true
  }

  /** A notification that repeats its own sound and vibration until it is opened or put away. */
  @SuppressLint("MissingPermission")
  fun ringWithoutService(context: Context, alert: SosAlert) {
    val notification = builder(context, alert, CHANNEL_RINGS).setTimeoutAfter(RING_MS).build()
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    context.getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification)
    showScreen(context, alert)
  }

  /** Somebody closed the SOS: nobody has to hurry any more. */
  fun over(context: Context, sosId: String) {
    val ringing = SosAlarmService.current
    if (ringing != null && ringing.alert?.sosId != sosId) return
    end(context, keepNote = null)
  }

  /** Stops the sound and closes the screen. `keepNote`: leave a quiet notification, so the SOS is not forgotten. */
  fun end(context: Context, keepNote: SosAlert?) {
    SosAlarmService.current?.silence()
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.cancel(NOTIFICATION_ID)
    if (keepNote != null) manager.notify(NOTIFICATION_ID, quietNote(context, keepNote))
  }

  /** Works when the app is open, or with "Display over other apps". Otherwise Android ignores it. */
  fun showScreen(context: Context, alert: SosAlert) {
    try {
      context.startActivity(screen(context, alert, open = false))
    } catch (error: Exception) {
      Log.w(TAG, "Screen not shown", error)
    }
  }

  /** The red screen is visible, so the box at the top is only in the way. The buttons stay in the list. */
  fun screenVisible(context: Context, alert: SosAlert) {
    if (SosAlarmService.current == null) return
    val behind = builder(context, alert, CHANNEL_BEHIND).setFullScreenIntent(null, false)
      .setPriority(NotificationCompat.PRIORITY_LOW).setSilent(true).build()
    context.getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, behind)
  }

  fun ringingNotification(context: Context, alert: SosAlert): Notification = builder(context, alert, CHANNEL).build()

  private fun builder(context: Context, alert: SosAlert, channel: String): NotificationCompat.Builder {
    val stop = PendingIntent.getService(
      context, 1, alert.putInto(Intent(context, SosAlarmService::class.java).setAction(SosAlarmService.STOP)), FLAGS
    )
    return base(context, alert, channel)
      .setOngoing(true)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setFullScreenIntent(PendingIntent.getActivity(context, 2, screen(context, alert, open = false), FLAGS), true)
      .addAction(0, SosTexts.stop(context), stop)
      .addAction(0, SosTexts.open(context), openIntent(context, alert))
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
  }

  private fun quietNote(context: Context, alert: SosAlert): Notification =
    base(context, alert, CHANNEL).setAutoCancel(true).setSilent(true).build()

  private fun base(context: Context, alert: SosAlert, channel: String) = NotificationCompat.Builder(context, channel)
    .setSmallIcon(icon(context))
    .setColor(SosAlarmActivity.RED)
    .setContentTitle(alert.title)
    .setContentText(alert.text)
    .setStyle(NotificationCompat.BigTextStyle().bigText(alert.text))
    .setPriority(NotificationCompat.PRIORITY_MAX)
    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
    .setContentIntent(openIntent(context, alert))

  private fun openIntent(context: Context, alert: SosAlert) =
    PendingIntent.getActivity(context, 3, screen(context, alert, open = true), FLAGS)

  private fun screen(context: Context, alert: SosAlert, open: Boolean) =
    alert.putInto(Intent(context, SosAlarmActivity::class.java))
      .setAction(if (open) SosAlarmActivity.OPEN else SosAlarmActivity.SHOW)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

  private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  @SuppressLint("DiscouragedApi") // the icon is made by the expo-notifications plugin, so it has no R class here
  fun icon(context: Context): Int =
    context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
      .takeIf { it != 0 } ?: android.R.drawable.stat_sys_warning

  private fun createChannels(context: Context, manager: NotificationManager) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val name = SosTexts.channel(context)
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
    )
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_BEHIND, "$name 3", NotificationManager.IMPORTANCE_LOW).apply {
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
    )
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_RINGS, "$name 2", NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(
          RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
          AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
        )
        enableVibration(true)
        vibrationPattern = VIBRATION
        enableLights(true)
        lightColor = Color.RED
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
    )
  }
}
