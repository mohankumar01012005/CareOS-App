package com.careos.sosalarm

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/** Lets the app open over the lock screen when a call was just taken there, before any JavaScript runs. */
class CallPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context?): List<ReactActivityLifecycleListener> =
    listOf(object : ReactActivityLifecycleListener {
      override fun onCreate(activity: Activity, savedInstanceState: Bundle?) = check(activity, activity.intent)

      override fun onNewIntent(intent: Intent?): Boolean {
        SosAlarmModule.activity()?.let { check(it, intent) }
        return false
      }
    })

  /** Other apps can open our links too, so the call must be the one accepted on this phone a moment ago. */
  private fun check(activity: Activity, intent: Intent?) {
    val link = intent?.data ?: return
    if (link.scheme != "careosmobile" || link.getQueryParameter("to") != "call") return
    val callId = link.getQueryParameter("callId")
    if (callId != null && callId == CallRinger.accepted) CallSounds.overLockScreen(activity, true)
  }
}
