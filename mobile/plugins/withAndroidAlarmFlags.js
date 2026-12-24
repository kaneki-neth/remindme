const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo config plugin that enables Android MainActivity to wake the screen
 * and render over the lock screen when a Full-Screen Intent alarm fires.
 */
module.exports = function withAndroidAlarmFlags(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults;
    const application = manifest?.manifest?.application?.[0];
    const activities = application?.activity ?? [];
    const mainActivity = activities.find(
      (activity) => activity?.$?.['android:name'] === '.MainActivity'
    );

    if (mainActivity && mainActivity.$) {
      mainActivity.$['android:showWhenLocked'] = 'true';
      mainActivity.$['android:turnScreenOn'] = 'true';
    }

    return modConfig;
  });
};
