package com.careos.sosalarm

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

/** What the app itself needs: the words, chat notifications, and the two permissions for the full screen (src/features/sos/alarm.ts). */
class SosAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("SosAlarm")

    OnCreate { current = WeakReference(this@SosAlarmModule) }

    Function("setTexts") { texts: Map<String, String> -> SosTexts.save(context, texts) }

    /** A message came while the app is open on another page: show it with "Reply". False when that is not possible. */
    Function("showChat") { received: String -> ChatNotification.showWaiting(context, received) }

    /** The chat was opened: its notification is not needed any more. */
    Function("clearChat") { circleId: String, chatId: String -> ChatNotification.clear(context, circleId, chatId) }

    /** May it open over the lock screen? Always before Android 14. */
    Function("canShowOnLockScreen") {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE ||
        context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
    }

    /** May it open over another app that is being used? */
    Function("canShowOverApps") { Settings.canDrawOverlays(context) }

    Function("openLockScreenSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        openSettings(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
      }
    }

    Function("openOverAppsSettings") { openSettings(Settings.ACTION_MANAGE_OVERLAY_PERMISSION) }
  }

  companion object {
    private var current: WeakReference<SosAlarmModule>? = null

    /** Is the app itself open, maybe behind the alarm? */
    fun appIsOpen(): Boolean = current?.get()?.appContext?.currentActivity != null
  }

  private fun openSettings(action: String) {
    val flags = Intent.FLAG_ACTIVITY_NEW_TASK
    try {
      context.startActivity(Intent(action, Uri.parse("package:${context.packageName}")).addFlags(flags))
    } catch (_: Exception) {
      // Some phones do not have this page: open the page of the app.
      val app = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
      context.startActivity(app.addFlags(flags))
    }
  }
}
