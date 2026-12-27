package com.careos.sosalarm

import android.annotation.SuppressLint
import android.app.ActivityManager
import android.app.KeyguardManager
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationCompat.MessagingStyle
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import org.json.JSONObject

/**
 * One notification per chat, with the last messages and a "Reply" button that works without opening CareOS.
 * It comes at once with the words of the push; the text of the message follows when the server has answered.
 */
object ChatNotification {
  const val ANSWER = "answer"
  /** Made by the app (src/features/notifications/device.ts). */
  private const val CHANNEL = "family"
  private const val ID = 505113
  private const val KEEP = 8
  /** Android needs a moment to list a notification it has just shown. */
  private const val JUST_SHOWN_MS = 3_000L

  private class Line(val id: String, val from: String?, val text: String, val at: Long)
  private class Chat(val lines: MutableList<Line>, val push: Bundle, var shownAt: Long)

  private val chats = HashMap<String, Chat>()

  /** A push that came while the app is on the screen: the app decides (the chat itself may be open). */
  private class Waiting(val push: Bundle, var message: JSONObject? = null)
  private val waiting = LinkedHashMap<String, Waiting>()

  /** False: the normal way goes on (the app is on the screen, or cannot answer from here yet). */
  @Synchronized
  fun show(context: Context, extras: Bundle?, data: JSONObject): Boolean {
    if (!appIsOnScreen(context)) return showNow(context, extras, data)
    if (extras != null && data.optString("type") == "CHAT_MESSAGE") {
      waiting[lineId(data)] = Waiting(Bundle(extras))
      while (waiting.size > KEEP) waiting.remove(waiting.keys.first())
    }
    return false
  }

  /** The app is on the screen with something else than this chat. False: it has to show the push itself. */
  @Synchronized
  fun showWaiting(context: Context, received: String): Boolean {
    val one = waiting.remove(received) ?: return false
    val data = data(one.push) ?: return false
    if (!showNow(context, one.push, data)) return false
    one.message?.let { showText(context, data, it) }
    return true
  }

  private fun showNow(context: Context, extras: Bundle?, data: JSONObject): Boolean {
    if (extras == null || data.optString("type") != "CHAT_MESSAGE" || data.optString("received").isEmpty()) return false
    if (SosTexts.saved(context, "replyKey") == null || SosTexts.server(context) == null) return false
    val manager = context.getSystemService(NotificationManager::class.java)
    if (!manager.areNotificationsEnabled()) return false
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.getNotificationChannel(CHANNEL) == null) return false

    val title = extras.getString("gcm.notification.title") ?: extras.getString("title") ?: "CareOS"
    val body = extras.getString("gcm.notification.body") ?: extras.getString("message") ?: return false
    val tag = tag(data)
    val before = chats[tag]?.takeIf { isShown(manager, tag, it) }?.lines ?: mutableListOf()
    val id = lineId(data)
    if (before.any { it.id == id }) return true // the same push twice
    before.add(Line(id, title, body, System.currentTimeMillis()))
    while (before.size > KEEP) before.removeAt(0)
    val chat = Chat(before, Bundle(extras), 0)
    chats[tag] = chat
    post(context, tag, chat, data, quiet = false)
    return true
  }

  /** Puts the real words in place of "... sent you a message", without a second sound. */
  @Synchronized
  fun showText(context: Context, data: JSONObject, message: JSONObject) {
    waiting[lineId(data)]?.let {
      it.message = message // the app has not decided yet
      return
    }
    val tag = tag(data)
    val chat = chats[tag] ?: return
    // Opened or put away meanwhile: it must not come back.
    if (!isShown(context.getSystemService(NotificationManager::class.java), tag, chat)) return
    val index = chat.lines.indexOfFirst { it.id == lineId(data) }
    if (index < 0) return
    val old = chat.lines[index]
    val from = message.optJSONObject("sender")?.optString("name")?.ifEmpty { null } ?: old.from
    chat.lines[index] = Line(old.id, from, words(context, message).ifEmpty { return }, old.at)
    post(context, tag, chat, data(chat), quiet = true)
  }

  /** What I answered. `failed`: it stays with "Try again", so nothing has to be typed twice. */
  @Synchronized
  fun showAnswer(context: Context, push: Bundle, id: String, text: String, state: AnswerState) {
    val data = data(push) ?: return
    val tag = tag(data)
    // Android may have ended our process since the notification came: then only the answer is shown.
    val chat = chats.getOrPut(tag) { Chat(mutableListOf(), push, 0) }
    chat.lines.removeAll { it.id == id }
    val mark = when (state) {
      AnswerState.SENDING -> "🕓"
      AnswerState.SENT -> "✓"
      AnswerState.FAILED -> "⚠ " + SosTexts.get(context, "notSent", "Not sent")
    }
    chat.lines.add(Line(id, null, "$text  $mark", System.currentTimeMillis()))
    val again = if (state == AnswerState.FAILED) answerIntent(context, tag, push).putExtra(ANSWER, text).putExtra("id", id) else null
    post(context, tag, chat, data, quiet = true, again = again, leave = state == AnswerState.SENT)
    if (state == AnswerState.SENT) chats.remove(tag)
  }

  @Synchronized
  fun clear(context: Context, circleId: String, chatId: String) {
    val tag = "$circleId|$chatId"
    chats.remove(tag)
    context.getSystemService(NotificationManager::class.java).cancel(tag, ID)
  }

  enum class AnswerState { SENDING, SENT, FAILED }

  private fun post(context: Context, tag: String, chat: Chat, data: JSONObject, quiet: Boolean, again: Intent? = null, leave: Boolean = false) {
    val group = data.optString("chatId") == "all"
    val me = Person.Builder().setName(SosTexts.get(context, "me", "You")).build()
    val style = MessagingStyle(me).setGroupConversation(group)
    if (group) style.conversationTitle = SosTexts.get(context, "everyone", "Everyone")
    for (line in chat.lines) {
      style.addMessage(line.text, line.at, line.from?.let { Person.Builder().setName(it).setKey(it).build() })
    }
    val input = RemoteInput.Builder(ANSWER).setLabel(SosTexts.get(context, "reply", "Reply")).build()
    val reply = NotificationCompat.Action.Builder(SosAlarm.icon(context), SosTexts.get(context, "reply", "Reply"), broadcast(context, tag, answerIntent(context, tag, chat.push), 1))
      .addRemoteInput(input)
      .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
      .setShowsUserInterface(false)
      // On a locked phone nobody else can write in this person's name.
      .setAuthenticationRequired(true)
      .build()
    val note = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(SosAlarm.icon(context))
      .setStyle(style)
      .setContentIntent(open(context, tag, chat.push))
      .setAutoCancel(true)
      .setCategory(NotificationCompat.CATEGORY_MESSAGE)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      // Phones set to hide private things on the lock screen show only "CareOS: new notification".
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setOnlyAlertOnce(quiet)
      .addAction(reply)
    if (again != null) {
      note.addAction(0, SosTexts.get(context, "retry", "Try again"), broadcast(context, tag, again, 2))
    }
    if (leave) note.setTimeoutAfter(2_000)
    chat.shownAt = System.currentTimeMillis()
    @SuppressLint("MissingPermission") // asked in show(); without it Android ignores this
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.notify(tag, ID, note.build())
  }

  /** The same as a tap on a normal push: expo-notifications finds the push in the extras and the app opens the chat. */
  private fun open(context: Context, tag: String, push: Bundle): PendingIntent {
    val app = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: Intent()
    app.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtras(push)
    return PendingIntent.getActivity(context, tag.hashCode(), app, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun answerIntent(context: Context, tag: String, push: Bundle) =
    Intent(context, ChatAnswerReceiver::class.java).setData(Uri.fromParts("careos-chat", tag, null)).putExtra("push", push)

  private fun broadcast(context: Context, tag: String, intent: Intent, code: Int): PendingIntent {
    // Android writes the typed text into the intent, so that one has to be changeable. It only goes to our own receiver.
    val change = if (code == 1 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else if (code == 1) 0 else PendingIntent.FLAG_IMMUTABLE
    return PendingIntent.getBroadcast(context, tag.hashCode() + code, intent, PendingIntent.FLAG_UPDATE_CURRENT or change)
  }

  private fun words(context: Context, message: JSONObject): String {
    val file = message.optJSONObject("file") ?: return message.optString("text")
    return when (file.optString("kind")) {
      "PHOTO" -> "📷 " + SosTexts.get(context, "photo", "Photo")
      "VIDEO" -> "🎥 " + SosTexts.get(context, "video", "Video")
      "VOICE" -> "🎤 " + SosTexts.get(context, "voice", "Voice message")
      else -> "📄 " + file.optString("name")
    }
  }

  private fun isShown(manager: NotificationManager, tag: String, chat: Chat) =
    System.currentTimeMillis() - chat.shownAt < JUST_SHOWN_MS || manager.activeNotifications.any { it.id == ID && it.tag == tag }

  fun data(push: Bundle): JSONObject? = push.getString("body")?.let { runCatching { JSONObject(it) }.getOrNull() }
  private fun data(chat: Chat) = data(chat.push) ?: JSONObject()
  private fun tag(data: JSONObject) = "${data.optString("circleId")}|${data.optString("chatId")}"
  /** Every message has its own slip. */
  private fun lineId(data: JSONObject) = data.optString("received")

  private fun appIsOnScreen(context: Context): Boolean {
    if (context.getSystemService(KeyguardManager::class.java).isKeyguardLocked) return false
    val me = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(me)
    return me.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND && SosAlarmModule.appIsOpen()
  }
}
