package com.careos.sosalarm

import android.content.Intent
import android.util.Log
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import org.json.JSONObject

/**
 * Turns an SOS push into an alarm; every other push goes on to expo-notifications as before.
 * The push of a chat message is also confirmed to the server (ChatReceived), and while the app is not on the screen it
 * becomes a notification that can be answered (ChatNotification).
 *
 * `handleIntent` and not `onMessageReceived`: while the app is closed or in the background, Firebase shows a push with
 * a title by itself and never calls `onMessageReceived`. This way the server can keep sending the same push to
 * every phone, and older versions of the app still show it as a notification.
 */
class SosMessagingService : ExpoFirebaseMessagingService() {
  override fun handleIntent(intent: Intent) {
    val data = dataOf(intent)
    val done = try {
      data != null && (handleSos(intent, data) || handleCall(intent, data) || ChatNotification.show(applicationContext, intent.extras, data))
    } catch (error: Throwable) {
      Log.e(TAG, "Own notification failed, showing the normal one instead", error)
      false
    }
    if (!done) super.handleIntent(intent)
    // After the notification is there: the text of the message is then put into it.
    if (data != null) ChatReceived.confirm(applicationContext, data)
  }

  /** Expo puts the `data` of a push into "body", as JSON. Null when this is not a push. */
  private fun dataOf(intent: Intent): JSONObject? {
    if (intent.action != "com.google.android.c2dm.intent.RECEIVE") return null
    return runCatching { intent.extras?.getString("body")?.let { JSONObject(it) } }.getOrNull()
  }

  /** True when the alarm is ringing, so no second notification is needed. */
  private fun handleSos(intent: Intent, data: JSONObject): Boolean {
    val extras = intent.extras ?: return false
    val sosId = data.optString("sosId")
    if (sosId.isEmpty()) return false

    return when (data.optString("type")) {
      "SOS" -> {
        val message = RemoteMessage(extras)
        // The phone had no internet for a long time: tell, but do not ring as if it happened now.
        if (System.currentTimeMillis() - message.sentTime > TOO_OLD_MS) return false
        SosAlarm.ring(
          this,
          SosAlert(
            sosId,
            data.optString("circleId"),
            data.optString("id"),
            message.notification?.title ?: extras.getString("title") ?: "SOS",
            message.notification?.body ?: extras.getString("message") ?: ""
          )
        )
      }
      "SOS_OVER" -> {
        SosAlarm.over(this, sosId)
        false // "The SOS is over" is an ordinary notification
      }
      else -> false
    }
  }

  /** True when nothing else has to be shown. */
  private fun handleCall(intent: Intent, data: JSONObject): Boolean {
    val call = CallInfo.from(data) ?: return false
    return when (data.optString("type")) {
      "CALL" -> call.slip.isNotEmpty() && CallRinger.ring(applicationContext, call)
      "CALL_STOPPED" -> {
        CallRinger.over(applicationContext, call.callId, missed = null)
        true
      }
      "CALL_MISSED" -> {
        CallRinger.over(applicationContext, call.callId, missed = null)
        val message = intent.extras?.let { RemoteMessage(it) }
        CallRinger.showMissed(
          applicationContext, call,
          message?.notification?.title ?: intent.extras?.getString("title"),
          message?.notification?.body ?: intent.extras?.getString("message")
        )
        true
      }
      else -> false
    }
  }

  private companion object {
    const val TAG = "CareOS-SOS"
    const val TOO_OLD_MS = 60 * 60 * 1000L
  }
}
