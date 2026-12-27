package com.careos.sosalarm

import android.content.Context
import android.os.PowerManager
import android.util.Log
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/** Requests the phone makes by itself while the app may be closed. The address was saved by the app. */
object CareosServer {
  private const val TAG = "CareOS-Chat"
  private const val TIMEOUT_MS = 8_000
  private const val AWAKE_MS = 40_000L
  /** The internet can be weak just when the phone wakes up. */
  private val PAUSES_MS = listOf(0L, 2_000L, 5_000L)

  /** The answer, or null when the server could not be reached or refused. */
  fun post(context: Context, path: String, body: JSONObject): JSONObject? {
    val address = (SosTexts.server(context) ?: return null) + path
    for (pause in PAUSES_MS) {
      Thread.sleep(pause)
      var connection: HttpURLConnection? = null
      try {
        connection = URL(address).openConnection() as HttpURLConnection
        connection.requestMethod = "POST"
        connection.connectTimeout = TIMEOUT_MS
        connection.readTimeout = TIMEOUT_MS
        connection.doOutput = true
        connection.setRequestProperty("Content-Type", "application/json")
        connection.outputStream.use { it.write(body.toString().toByteArray()) }
        val code = connection.responseCode
        if (code < 300) return JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
        if (code < 500) return null // asking again would not help
      } catch (error: Exception) {
        Log.w(TAG, "No answer from the server: ${error.javaClass.simpleName}")
      } finally {
        connection?.disconnect()
      }
    }
    return null
  }

  /** Runs beside everything else (an SOS must never wait for it) and keeps the phone awake meanwhile. */
  fun inBackground(context: Context, work: () -> Unit) {
    thread(name = "careos-chat") {
      val awake = context.getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "careos:chat")
      awake.acquire(AWAKE_MS)
      try {
        work()
      } catch (error: Throwable) {
        Log.w(TAG, "Failed", error)
      } finally {
        if (awake.isHeld) awake.release()
      }
    }
  }
}
