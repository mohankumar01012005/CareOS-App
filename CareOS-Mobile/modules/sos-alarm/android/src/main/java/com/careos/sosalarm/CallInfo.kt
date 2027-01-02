package com.careos.sosalarm

import android.content.Context
import android.content.Intent
import android.net.Uri
import org.json.JSONObject

/** One call that rings on this phone, as it came with the push (or from the app, when no push came). */
data class CallInfo(
  val callId: String,
  val circleId: String,
  val personId: String,
  val name: String,
  val patient: String,
  val video: Boolean,
  val everyone: Boolean,
  /** Lets this phone say "it rings" and "not now" without a login. */
  val slip: String,
  /** On the clock of this phone. */
  val until: Long
) {
  fun json(): JSONObject = JSONObject()
    .put("callId", callId).put("circleId", circleId).put("personId", personId).put("actorName", name).put("patientName", patient)
    .put("video", video).put("everyone", everyone).put("slip", slip).put("until", until)

  fun putInto(intent: Intent): Intent = intent.putExtra(EXTRA, json().toString())

  /** Below the name. */
  fun about(context: Context): String =
    if (everyone) SosTexts.get(context, "callGroup", "Calls everyone in {{patient}}'s group").replace("{{patient}}", patient)
    else kind(context)

  fun kind(context: Context): String =
    if (video) SosTexts.get(context, "callVideo", "Video call") else SosTexts.get(context, "callAudio", "Voice call")

  /** Opens the app at `to` (src/app/open.tsx). */
  fun link(to: String): Uri = Uri.parse("careosmobile://open").buildUpon()
    .appendQueryParameter("to", to)
    .appendQueryParameter("circleId", circleId)
    .appendQueryParameter("callId", callId)
    .appendQueryParameter("with", if (everyone) "all" else personId)
    .appendQueryParameter("name", name)
    .appendQueryParameter("patient", patient)
    .appendQueryParameter("video", if (video) "1" else "0")
    .appendQueryParameter("at", System.currentTimeMillis().toString())
    .build()

  companion object {
    private const val EXTRA = "call"
    private const val RING_SECONDS = 45

    fun from(intent: Intent?): CallInfo? =
      intent?.getStringExtra(EXTRA)?.let { text -> runCatching { from(JSONObject(text)) }.getOrNull() }

    fun from(data: JSONObject): CallInfo? {
      val callId = data.optString("callId").ifEmpty { return null }
      val seconds = data.optInt("seconds", RING_SECONDS).coerceIn(1, 90)
      return CallInfo(
        callId, data.optString("circleId"), data.optString("personId"), data.optString("actorName").ifEmpty { "CareOS" },
        data.optString("patientName"), data.optBoolean("video"), data.optBoolean("everyone"), data.optString("slip"),
        data.optLong("until", 0).takeIf { it > 0 } ?: (System.currentTimeMillis() + seconds * 1000L)
      )
    }
  }
}
