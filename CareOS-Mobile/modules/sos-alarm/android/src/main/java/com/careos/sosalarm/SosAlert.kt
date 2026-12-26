package com.careos.sosalarm

import android.content.Intent
import android.net.Uri

/** What the phone knows about one SOS from the push message. The words are already in this person's language. */
data class SosAlert(
  val sosId: String,
  val circleId: String,
  val notificationId: String,
  val title: String,
  val text: String
) {
  fun putInto(intent: Intent): Intent = intent
    .putExtra("sosId", sosId)
    .putExtra("circleId", circleId)
    .putExtra("notificationId", notificationId)
    .putExtra("title", title)
    .putExtra("text", text)

  /** The page of this SOS in the app (src/app/open.tsx). */
  fun link(): Uri = Uri.parse("careosmobile:///open").buildUpon()
    .appendQueryParameter("to", "sos")
    .appendQueryParameter("sosId", sosId)
    .appendQueryParameter("circleId", circleId)
    .appendQueryParameter("notificationId", notificationId)
    .appendQueryParameter("at", System.currentTimeMillis().toString())
    .build()

  companion object {
    fun from(intent: Intent?): SosAlert? {
      val sosId = intent?.getStringExtra("sosId") ?: return null
      return SosAlert(
        sosId,
        intent.getStringExtra("circleId") ?: "",
        intent.getStringExtra("notificationId") ?: "",
        intent.getStringExtra("title") ?: "SOS",
        intent.getStringExtra("text") ?: ""
      )
    }
  }
}
