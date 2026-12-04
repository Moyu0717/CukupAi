package expo.modules.installedapps

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

// CukupAI's own notification listener. Replaces react-native-android-notification-listener,
// whose startService() from the background is blocked on Android 8+ (Honor/MIUI even more),
// so bank alerts were lost while the app was closed. Here nothing needs JS to be alive:
// a picked app's notification is saved to a small on-device queue, and the app sends the
// queue to the backend when it is open, comes to the foreground, or runs its background refresh.
class CukupNotificationListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    try {
      NotifStore.capture(applicationContext, sbn)
    } catch (_: Throwable) {
      // never crash the listener: Android unbinds a listener that crashes
    }
  }
}

object NotifStore {
  private const val PREFS = "cukup_notif"
  private const val QUEUE_MAX = 50
  private const val RECENT_MAX = 8
  private val RM = Regex("RM\\s?\\d", RegexOption.IGNORE_CASE)
  // keep in sync with DEFAULT_FINANCE_APPS / FINANCE_KEYWORDS in src/lib/notification-listener.ts
  val DEFAULT_APPS = listOf(
    "my.com.tngdigital.ewallet", "com.maybank2u.life", "com.maybank2u.m2umobile", "com.cimb.cimbocto", "com.cimbmalaysia",
    "com.grabtaxi.passenger", "com.shopee.my", "com.shopeepay.my", "com.rhbgroup.rhbmobilebanking", "com.hongleongbank.hlbmobile",
    "com.pbebank.mpay", "com.bankislam.go", "my.com.bsn.mybsn", "com.boost.wallet", "com.bigpay",
  )
  private val KEYWORDS = listOf("gxbank", "gx bank", "aeonbank", "boostbank", "bank", "ewallet", "e-wallet", "wallet", "pay")

  // set by the JS module while the app runs, so a new item is flushed at once
  @Volatile var onQueued: (() -> Unit)? = null

  private fun prefs(c: Context) = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun readApps(c: Context): Set<String> {
    val raw = prefs(c).getString("apps", null) ?: return DEFAULT_APPS.toSet()
    return try {
      val a = JSONArray(raw)
      (0 until a.length()).map { a.getString(it) }.toSet()
    } catch (_: Exception) {
      DEFAULT_APPS.toSet()
    }
  }

  @Synchronized
  fun capture(c: Context, sbn: StatusBarNotification) {
    val pkg = sbn.packageName ?: return
    if (pkg == c.packageName) return
    val n = sbn.notification ?: return
    if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return // children carry the real text
    val ex = n.extras ?: return
    val title = (ex.getCharSequence(Notification.EXTRA_TITLE_BIG) ?: ex.getCharSequence(Notification.EXTRA_TITLE))?.toString() ?: ""
    val text = (ex.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: ex.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: ""
    if (title.isBlank() && text.isBlank()) return
    val edited = prefs(c).getBoolean("edited", false)
    val lower = pkg.lowercase()
    val picked = readApps(c).contains(pkg) || (!edited && KEYWORDS.any { lower.contains(it) })
    if (!picked) {
      if (RM.containsMatchIn("$title $text")) addRecent(c, pkg, "not in list")
      return
    }
    val item = JSONObject().put("package", pkg).put("title", title).put("text", text).put("posted_at", sbn.postTime)
    val q = queue(c)
    q.put(item)
    saveQueue(c, q)
    addRecent(c, pkg, "seen")
    onQueued?.invoke()
  }

  private fun queue(c: Context): JSONArray = try {
    JSONArray(prefs(c).getString("queue", "[]"))
  } catch (_: Exception) {
    JSONArray()
  }

  private fun saveQueue(c: Context, q: JSONArray) {
    val trimmed = JSONArray()
    val start = maxOf(0, q.length() - QUEUE_MAX)
    for (i in start until q.length()) trimmed.put(q.get(i))
    prefs(c).edit().putString("queue", trimmed.toString()).apply()
  }

  /** Returns every queued item and empties the queue. JS puts back what it could not send. */
  @Synchronized
  fun drain(c: Context): List<Map<String, Any?>> {
    val q = queue(c)
    prefs(c).edit().putString("queue", "[]").apply()
    return (0 until q.length()).map { i ->
      val o = q.getJSONObject(i)
      mapOf("package" to o.optString("package"), "title" to o.optString("title"), "text" to o.optString("text"), "posted_at" to o.optLong("posted_at").toDouble())
    }
  }

  @Synchronized
  fun requeueJson(c: Context, json: String) {
    val items = try {
      JSONArray(json)
    } catch (_: Exception) {
      return
    }
    val q = JSONArray()
    for (i in 0 until items.length()) {
      val o = items.getJSONObject(i)
      q.put(JSONObject().put("package", o.optString("package")).put("title", o.optString("title")).put("text", o.optString("text")).put("posted_at", o.optLong("posted_at")))
    }
    val old = queue(c)
    for (i in 0 until old.length()) q.put(old.get(i))
    saveQueue(c, q)
  }

  @Synchronized
  fun addRecent(c: Context, app: String, result: String) {
    val r = recentArray(c)
    r.put(JSONObject().put("app", app).put("at", System.currentTimeMillis()).put("result", result))
    val trimmed = JSONArray()
    val start = maxOf(0, r.length() - RECENT_MAX)
    for (i in start until r.length()) trimmed.put(r.get(i))
    prefs(c).edit().putString("recent", trimmed.toString()).apply()
  }

  private fun recentArray(c: Context): JSONArray = try {
    JSONArray(prefs(c).getString("recent", "[]"))
  } catch (_: Exception) {
    JSONArray()
  }

  fun recent(c: Context): List<Map<String, Any?>> {
    val r = recentArray(c)
    return (0 until r.length()).map { i ->
      val o = r.getJSONObject(i)
      mapOf("app" to o.optString("app"), "at" to o.optLong("at").toDouble(), "result" to o.optString("result"))
    }
  }

  fun setApps(c: Context, apps: List<String>, edited: Boolean) {
    prefs(c).edit().putString("apps", JSONArray(apps).toString()).putBoolean("edited", edited).apply()
  }
}
