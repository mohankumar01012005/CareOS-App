package com.careos.sosalarm

import android.content.Context
import android.os.PowerManager
import android.util.Log
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Tells the server that a chat message reached this phone, so the writer gets two ticks. The app does not have to be
 * open: the push brings a signed slip (`received`) that only has to be sent back.
 */
object ChatReceived {
  private const val TAG = "CareOS-Chat"
  private const val TIMEOUT_MS = 8_000
  private const val AWAKE_MS = 30_000L
  /** The internet can be weak just when the phone wakes up. If all fail, opening the app does it. */
  private val PAUSES_MS = listOf(0L, 2_000L, 5_000L)

  /** Returns at once: an SOS that comes next must never wait for this. */
  fun confirm(context: Context, data: JSONObject) {
    if (data.optString("type") != "CHAT_MESSAGE") return
    val token = data.optString("received").ifEmpty { return }
    val server = SosTexts.server(context) ?: return
    thread(name = "chat-received") {
      val awake = context.getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "careos:chat")
      awake.acquire(AWAKE_MS)
      try {
        for (pause in PAUSES_MS) {
          Thread.sleep(pause)
          if (send("$server/api/notifications/received", token)) break
        }
      } catch (error: Throwable) {
        Log.w(TAG, "Not confirmed", error)
      } finally {
        if (awake.isHeld) awake.release()
      }
    }
  }

  /** False: worth another try. */
  private fun send(address: String, token: String): Boolean {
    var connection: HttpURLConnection? = null
    return try {
      connection = URL(address).openConnection() as HttpURLConnection
      connection.requestMethod = "POST"
      connection.connectTimeout = TIMEOUT_MS
      connection.readTimeout = TIMEOUT_MS
      connection.doOutput = true
      connection.setRequestProperty("Content-Type", "application/json")
      connection.outputStream.use { it.write(JSONObject().put("token", token).toString().toByteArray()) }
      connection.responseCode < 500
    } catch (error: java.io.IOException) {
      Log.w(TAG, "No answer from the server: ${error.javaClass.simpleName}")
      false
    } finally {
      connection?.disconnect()
    }
  }
}
