package com.careos.sosalarm

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.content.ContextCompat
import androidx.core.graphics.drawable.IconCompat
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/** An incoming call on this phone: starting and ending the ringing, its notifications, and what the buttons do. No JavaScript. */
object CallRinger {
  const val NOTIFICATION_ID = 505113
  private const val MISSED_ID = 505114
  val GREEN = 0xFF2E7D4F.toInt()
  val VIBRATION = longArrayOf(0, 1000, 1000)

  private const val TAG = "CareOS-Call"
  /** Silent: the service plays the ringtone, so opening the notification shade does not stop it. */
  private const val CHANNEL = "calls_incoming"
  /** Rings by itself, for when Android does not let the service start. */
  private const val CHANNEL_RINGS = "calls_incoming_rings"
  private const val CHANNEL_MISSED = "calls_missed"
  private const val FLAGS = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  /** Calls that are over: "it is over" can arrive before "it rings". */
  private val finished = LinkedHashSet<String>()
  /** The call the person just took on this phone: only this one may open the app over the lock screen. */
  @Volatile
  var accepted: String? = null
    private set
  /** Photo of who calls: call id and picture. */
  @Volatile
  var photo: Pair<String, Bitmap>? = null
    private set

  /** True when it rings, or must not ring any more: then no other notification is needed. */
  @Synchronized
  fun ring(context: Context, call: CallInfo): Boolean {
    if (call.callId in finished || CallRingService.current?.call?.callId == call.callId) return true
    if (CallService.current != null) return true // talking already
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled() && !SosAlarmModule.appIsOpen()) return false
    createChannels(context, manager)
    manager.cancel(call.callId, MISSED_ID)
    try {
      ContextCompat.startForegroundService(context, call.putInto(Intent(context, CallRingService::class.java).setAction(CallRingService.RING)))
    } catch (error: Exception) {
      Log.w(TAG, "Service not allowed to start, the notification rings by itself", error)
      ringWithoutService(context, call)
    }
    return true
  }

  @SuppressLint("MissingPermission")
  fun ringWithoutService(context: Context, call: CallInfo) {
    val left = (call.until - System.currentTimeMillis()).coerceAtLeast(1_000)
    // The style of a call needs a service or the full screen; with plain buttons it always shows.
    val notification = incoming(context, call, CHANNEL_RINGS).setTimeoutAfter(left).build()
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    context.getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification)
    showScreen(context, call)
    CareosServer.inBackground(context) { tell(context, call, "ringing") }
  }

  /** The caller gave up, somebody answered on another phone, or the time is over. */
  @Synchronized
  fun over(context: Context, callId: String, missed: CallInfo?) {
    remember(callId)
    val ringing = CallRingService.current
    if (ringing == null || ringing.call?.callId == callId) silence(context)
    if (missed != null) showMissed(context, missed, null, null)
  }

  /** Stops the sound and takes the notification away. The screen closes by itself. */
  fun silence(context: Context) {
    CallRingService.current?.stop()
    context.getSystemService(NotificationManager::class.java).cancel(NOTIFICATION_ID)
  }

  fun decline(context: Context, call: CallInfo) {
    over(context, call.callId, missed = null)
    val app = context.applicationContext
    CareosServer.inBackground(app) { tell(app, call, "decline") }
  }

  /** Silent at once. The app answers when it is open; the server meanwhile waits a little longer. */
  fun accept(context: Context, call: CallInfo) {
    accepted = call.callId
    over(context, call.callId, missed = null)
    val app = context.applicationContext
    CareosServer.inBackground(app) { tell(app, call, "accepting") }
  }

  fun forgetAccepted() {
    accepted = null
  }

  private fun remember(callId: String) {
    finished.add(callId)
    if (finished.size > 50) finished.remove(finished.first())
  }

  /** The answer of the server: is it still ringing? Null when it could not be reached. */
  fun tell(context: Context, call: CallInfo, action: String): JSONObject? =
    CareosServer.post(context, "/api/notifications/call", JSONObject().put("call", call.slip).put("action", action))?.optJSONObject("data")

  /** `path` is an address on our own server; anything else is ignored. */
  fun loadPhoto(context: Context, call: CallInfo, path: String) {
    if (photo?.first == call.callId || !path.startsWith("/api/")) return
    val connection = URL((SosTexts.server(context) ?: return) + path).openConnection() as HttpURLConnection
    try {
      connection.connectTimeout = 8_000
      connection.readTimeout = 8_000
      BitmapFactory.decodeStream(connection.inputStream)?.let { photo = call.callId to it }
    } catch (error: Exception) {
      Log.w(TAG, "No photo: ${error.javaClass.simpleName}")
    } finally {
      connection.disconnect()
    }
  }

  /** Works when the app is open, or with "Display over other apps". Otherwise the notification is there. */
  fun showScreen(context: Context, call: CallInfo) {
    try {
      context.startActivity(screen(context, call, IncomingCallActivity.SHOW))
    } catch (error: Exception) {
      Log.w(TAG, "Screen not shown", error)
    }
  }

  fun incomingNotification(context: Context, call: CallInfo, quiet: Boolean = false): Notification =
    incoming(context, call, CHANNEL).apply { if (quiet) setSilent(true).setFullScreenIntent(null, false) }.build()

  private fun incoming(context: Context, call: CallInfo, channel: String): NotificationCompat.Builder {
    val decline = PendingIntent.getService(
      context, 11, call.putInto(Intent(context, CallRingService::class.java).setAction(CallRingService.DECLINE)), FLAGS
    )
    val answer = PendingIntent.getActivity(context, 12, screen(context, call, IncomingCallActivity.ANSWER), FLAGS)
    val show = PendingIntent.getActivity(context, 13, screen(context, call, IncomingCallActivity.SHOW), FLAGS)
    val builder = NotificationCompat.Builder(context, channel)
      .setSmallIcon(R.drawable.careos_call)
      .setContentTitle(call.name)
      .setContentText(call.about(context))
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setContentIntent(show)
      .setFullScreenIntent(show, true)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
    return if (channel == CHANNEL) builder.setStyle(
      NotificationCompat.CallStyle.forIncomingCall(person(call), decline, answer).setIsVideo(call.video)
    )
    else builder.addAction(0, SosTexts.get(context, "callDecline", "Decline"), decline)
      .addAction(0, SosTexts.get(context, "callAccept", "Accept"), answer)
  }

  fun person(call: CallInfo): Person = Person.Builder().setName(call.name).setImportant(true)
    .apply { photo?.takeIf { it.first == call.callId }?.let { setIcon(IconCompat.createWithBitmap(it.second)) } }.build()

  /** `title` and `text` come with the push; without them (the time ran out on this phone) our own saved words. */
  @SuppressLint("MissingPermission")
  fun showMissed(context: Context, call: CallInfo, title: String?, text: String?) {
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return
    createChannels(context, manager)
    fun open(request: Int, to: String): PendingIntent {
      val fresh = if (SosAlarmModule.appIsOpen()) 0 else Intent.FLAG_ACTIVITY_CLEAR_TASK
      val intent = Intent(Intent.ACTION_VIEW, call.link(to)).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or fresh)
      return PendingIntent.getActivity(context, call.callId.hashCode() + request, intent, FLAGS)
    }
    val note = NotificationCompat.Builder(context, CHANNEL_MISSED)
      .setSmallIcon(R.drawable.careos_call)
      .setColor(SosAlarmActivity.RED)
      .setContentTitle(title ?: SosTexts.get(context, "callMissed", "Missed call"))
      .setContentText(text ?: call.name)
      .setCategory(NotificationCompat.CATEGORY_MISSED_CALL)
      .setAutoCancel(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(open(0, "calls"))
      .addAction(0, SosTexts.get(context, "callBack", "Call back"), open(1, "callback"))
      .build()
    manager.notify(call.callId, MISSED_ID, note)
  }

  /** The list of calls was opened. */
  fun clearMissed(context: Context) {
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.activeNotifications.filter { it.id == MISSED_ID }.forEach { manager.cancel(it.tag, MISSED_ID) }
  }

  private fun screen(context: Context, call: CallInfo, action: String) =
    call.putInto(Intent(context, IncomingCallActivity::class.java)).setAction(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

  private fun createChannels(context: Context, manager: NotificationManager) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val name = SosTexts.get(context, "callChannel", "Calls")
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(null, null)
        enableVibration(false)
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
    )
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_RINGS, "$name 2", NotificationManager.IMPORTANCE_HIGH).apply {
        setSound(
          RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
          AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).build()
        )
        enableVibration(true)
        vibrationPattern = VIBRATION
        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      }
    )
    manager.createNotificationChannel(
      NotificationChannel(CHANNEL_MISSED, SosTexts.get(context, "callMissed", "Missed call"), NotificationManager.IMPORTANCE_DEFAULT)
    )
  }
}
