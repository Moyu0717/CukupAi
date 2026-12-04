package expo.modules.installedapps

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.Drawable
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream

// Lists the apps the user could let CukupAI read notifications from, so the
// whitelist in Settings is picked from real apps instead of a hard-coded list.
// Only apps with a launcher activity are visible (and only via <queries>, no
// QUERY_ALL_PACKAGES).
class InstalledAppsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InstalledApps")

    AsyncFunction("getApps") {
      val context = appContext.reactContext ?: throw Exception("React context lost")
      val pm = context.packageManager
      val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
      val ownPackage = context.packageName
      val apps = pm.queryIntentActivities(intent, 0)
        .filter { it.activityInfo?.applicationInfo != null && it.activityInfo.packageName != ownPackage }
        .distinctBy { it.activityInfo.packageName }
        .map { info ->
          val appInfo = info.activityInfo.applicationInfo
          val label = pm.getApplicationLabel(appInfo)?.toString() ?: info.activityInfo.packageName
          mapOf(
            "packageName" to info.activityInfo.packageName,
            "label" to label,
            "icon" to iconBase64(pm.getApplicationIcon(appInfo)),
          )
        }
        .sortedBy { it["label"] as? String ?: "" }
      apps
    }

    Events("onNotificationQueued")

    OnCreate {
      NotifStore.onQueued = {
        try { sendEvent("onNotificationQueued", mapOf<String, Any?>()) } catch (_: Throwable) {}
      }
    }

    OnDestroy { NotifStore.onQueued = null }

    Function("setReadApps") { apps: List<String>, edited: Boolean -> NotifStore.setApps(ctx(), apps, edited) }
    Function("drainQueue") { NotifStore.drain(ctx()) }
    Function("requeue") { json: String -> NotifStore.requeueJson(ctx(), json) }
    Function("getRecent") { NotifStore.recent(ctx()) }
    Function("addRecent") { app: String, result: String -> NotifStore.addRecent(ctx(), app, result) }
    Function("isListenerEnabled") {
      val c = ctx()
      val me = ComponentName(c, CukupNotificationListener::class.java)
      val flat = Settings.Secure.getString(c.contentResolver, "enabled_notification_listeners") ?: ""
      flat.split(":").mapNotNull { ComponentName.unflattenFromString(it) }.any { it == me }
    }
    Function("openListenerSettings") {
      ctx().startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    // asks Android to reconnect the listener if a battery manager (Honor, MIUI) unbound it
    Function("rebindListener") {
      val c = ctx()
      try { NotificationListenerService.requestRebind(ComponentName(c, CukupNotificationListener::class.java)) } catch (_: Throwable) {}
    }
  }

  private fun ctx(): Context = appContext.reactContext?.applicationContext ?: throw Exception("React context lost")

  private fun iconBase64(drawable: Drawable): String {
    val size = 96
    val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    drawable.setBounds(0, 0, size, size)
    drawable.draw(canvas)
    val png = ByteArrayOutputStream().use { out ->
      bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
      out.toByteArray()
    }
    bmp.recycle()
    return Base64.encodeToString(png, Base64.NO_WRAP)
  }
}
