import type { ConfigContext, ExpoConfig } from 'expo/config';

import brand from './brand.json';

/**
 * app.json holds the config. This file adds what changes per machine or per account:
 *  - the app name, bundle ID and App Group from brand.json (one place to rename the app),
 *  - the Screen Time plugin (react-native-device-activity), which adds the three extensions
 *    (usage monitor, shield screen, shield button) sharing that App Group,
 *  - the Apple Team ID, which the Screen Time extensions need for signing. It comes from the
 *    APPLE_TEAM_ID env var (EAS environment "production", set by the release workflow),
 *  - the OTA update URL, once `eas init` has written the project ID into app.json,
 *  - the build number, when the release workflow passes WORDSCROLL_BUILD_NUMBER. The Screen Time
 *    extensions take their build number from here at prebuild; without it they stay at "1" and
 *    App Store Connect warns that it doesn't match the app's. fingerprint.config.js keeps this
 *    number out of the OTA fingerprint.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const appleTeamId = process.env.APPLE_TEAM_ID || process.env.EXPO_APPLE_TEAM_ID;
  const buildNumber = process.env.WORDSCROLL_BUILD_NUMBER;
  // Web build served from a sub-path (GitHub Pages: /word-scroll/app).
  const webBase = process.env.WORDSCROLL_WEB_BASE;
  const projectId = (config.extra?.eas as { projectId?: string } | undefined)?.projectId;
  return {
    ...(config as ExpoConfig),
    name: brand.name,
    slug: brand.slug,
    scheme: brand.scheme,
    ios: {
      ...config.ios,
      bundleIdentifier: brand.bundleId,
      ...(buildNumber ? { buildNumber } : {}),
      ...(appleTeamId ? { appleTeamId } : {}),
    },
    web: { ...config.web, name: brand.name },
    ...(webBase ? { experiments: { ...config.experiments, baseUrl: webBase } } : {}),
    plugins: [...(config.plugins ?? []), ['react-native-device-activity', { appGroup: brand.appGroup }]],
    ...(projectId
      ? { updates: { url: `https://u.expo.dev/${projectId}`, checkAutomatically: 'ON_LOAD', fallbackToCacheTimeout: 0 } }
      : {}),
  };
};
