const { AndroidConfig, withAndroidManifest } = require("@expo/config-plugins");

const FULL_SCREEN_PERMISSION = "android.permission.USE_FULL_SCREEN_INTENT";

module.exports = function withTrustedEyesCalls(config) {
  return withAndroidManifest(config, (androidConfig) => {
    const manifest = androidConfig.modResults.manifest;
    manifest["uses-permission"] = manifest["uses-permission"] || [];
    if (!manifest["uses-permission"].some((entry) => entry.$?.["android:name"] === FULL_SCREEN_PERMISSION)) {
      manifest["uses-permission"].push({ $: { "android:name": FULL_SCREEN_PERMISSION } });
    }

    const mainActivity = AndroidConfig.Manifest.getMainActivityOrThrow(androidConfig.modResults);
    mainActivity.$["android:showWhenLocked"] = "true";
    mainActivity.$["android:turnScreenOn"] = "true";
    return androidConfig;
  });
};
