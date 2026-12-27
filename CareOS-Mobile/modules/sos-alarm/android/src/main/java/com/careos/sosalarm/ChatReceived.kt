package com.careos.sosalarm

import android.content.Context
import org.json.JSONObject

/**
 * Tells the server that a chat message reached this phone, so the writer gets two ticks. The app does not have to be
 * open: the push brings a signed slip (`received`) that only has to be sent back. If it fails, opening the app does it.
 * With the key of this phone the server also answers with the message, which is not in the push (that goes through Google).
 */
object ChatReceived {
  fun confirm(context: Context, data: JSONObject) {
    if (data.optString("type") != "CHAT_MESSAGE") return
    val token = data.optString("received").ifEmpty { return }
    CareosServer.inBackground(context) {
      val body = JSONObject().put("token", token)
        .put("device", SosTexts.saved(context, "pushToken")).put("key", SosTexts.saved(context, "replyKey"))
      val message = CareosServer.post(context, "/api/notifications/received", body)?.optJSONObject("data")?.optJSONObject("message")
      if (message != null) ChatNotification.showText(context, data, message)
    }
  }
}
