package com.careos.sosalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import androidx.core.app.RemoteInput
import com.careos.sosalarm.ChatNotification.AnswerState
import org.json.JSONObject
import java.security.SecureRandom

/** Sends an answer that was typed into a chat notification, also while CareOS is closed. */
class ChatAnswerReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val push = intent.getBundleExtra("push") ?: return
    val token = ChatNotification.data(push)?.optString("received")?.ifEmpty { null } ?: return
    // Typed now, or kept for "Try again" with its id, so it is never saved twice.
    val typed = RemoteInput.getResultsFromIntent(intent)?.getCharSequence(ChatNotification.ANSWER)
    val text = (typed ?: intent.getStringExtra(ChatNotification.ANSWER))?.toString()?.trim().orEmpty()
    if (text.isEmpty()) return
    val id = intent.getStringExtra("id")?.takeIf { typed == null } ?: newId()
    val app = context.applicationContext

    ChatNotification.showAnswer(app, push, id, text, AnswerState.SENDING)
    val pending = goAsync()
    // Android stops waiting for a receiver after 10 seconds; the wake lock carries on after that.
    val main = Handler(Looper.getMainLooper())
    val finish = object : Runnable {
      private var done = false
      override fun run() {
        if (!done) pending.finish()
        done = true
      }
    }
    main.postDelayed(finish, 8_000)
    CareosServer.inBackground(app) {
      try {
        val body = JSONObject().put("token", token).put("id", id).put("text", text)
          .put("device", SosTexts.saved(app, "pushToken")).put("key", SosTexts.saved(app, "replyKey"))
        val sent = CareosServer.post(app, "/api/notifications/reply", body) != null
        ChatNotification.showAnswer(app, push, id, text, if (sent) AnswerState.SENT else AnswerState.FAILED)
      } finally {
        main.post(finish)
      }
    }
  }

  /** 24 hex characters, like the ids the app makes: sending the same id again never saves it twice. */
  private fun newId(): String {
    val random = ByteArray(8).also { SecureRandom().nextBytes(it) }
    return "%08x".format(System.currentTimeMillis() / 1000) + random.joinToString("") { "%02x".format(it) }
  }
}
