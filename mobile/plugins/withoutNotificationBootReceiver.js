// On Android 15 (API 35+) the notification-listener library's BootUpReceiver
// can crash the app on first open after reboot with
// ForegroundServiceDidNotStartInTimeException. We don't need the boot receiver:
// CukupAI only reads notifications while the app runs, and the widget updates
// through Android's own widget update mechanism. So remove the receiver from
// the merged manifest (tools:node="remove" wins over the library's manifest).
const { withAndroidManifest } = require("expo/config-plugins");

const RECEIVER_NAME = "com.lesimoes.androidnotificationlistener.BootUpReceiver";

function removeBootReceiver(androidManifest) {
  const manifest = androidManifest.manifest;
  // tools: namespace must be declared on <manifest> for tools:node to work
  if (!manifest.$ || !manifest.$["xmlns:tools"]) {
    manifest.$ = { ...(manifest.$ ?? {}), "xmlns:tools": "http://schemas.android.com/tools" };
  }
  const app = manifest.application?.[0];
  if (!app) return androidManifest;
  // the app manifest doesn't contain the library's receiver, so if find() misses,
  // push a tools:node="remove" stub — the manifest merger then drops the library's entry
  app.receiver = app.receiver ?? [];
  const boot = app.receiver.find((r) => r.$?.["android:name"] === RECEIVER_NAME);
  if (boot) boot.$["tools:node"] = "remove";
  else app.receiver.push({ $: { "android:name": RECEIVER_NAME, "tools:node": "remove" } });
  return androidManifest;
}

const withManifest = (config) =>
  withAndroidManifest(config, (config) => {
    config.modResults = removeBootReceiver(config.modResults);
    return config;
  });

// single-entry plugin so app.json can list it as "./plugins/withoutNotificationBootReceiver"
module.exports = (config) => withManifest(config);
