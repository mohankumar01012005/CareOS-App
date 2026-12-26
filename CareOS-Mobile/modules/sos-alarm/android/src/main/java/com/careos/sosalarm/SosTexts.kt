package com.careos.sosalarm

import android.content.Context

/** Words of the alarm in the language of the app. The app saves them here, because it is not running when it rings. */
object SosTexts {
  private const val FILE = "careos_sos"

  fun save(context: Context, texts: Map<String, String>) {
    val edit = context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit()
    texts.forEach { (key, value) -> edit.putString(key, value) }
    edit.apply()
  }

  private fun get(context: Context, key: String, english: String): String =
    context.getSharedPreferences(FILE, Context.MODE_PRIVATE).getString(key, null) ?: english

  fun open(context: Context) = get(context, "open", "See and help")
  fun stop(context: Context) = get(context, "stop", "Stop ringing")
  fun channel(context: Context) = get(context, "channel", "SOS alarm")
}
