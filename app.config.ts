import type { ConfigContext, ExpoConfig } from 'expo/config';

import brand from './brand.json';

/**
 * app.json holds the config. This file adds what changes per machine or per account:
 *  - the app name, bundle ID and App Group from brand.json (one place to rename the app),
 *  - the Screen Time plugin (react-native-device-activity), which adds the three extensions
 *    (usage monitor, shield screen, shield button) sharing that App Group,
 *  - the Apple Team ID, which the Screen Time extensions need for signing. It comes from the
 *    APPLE_TEAM_ID env var (EAS environment "production", set by the release workflow),
 *  - the OTA update URL, once `eas init` has written the project ID into app.json.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const appleTeamId = process.env.APPLE_TEAM_ID || process.env.EXPO_APPLE_TEAM_ID;
  const projectId = (config.extra?.eas as { projectId?: string } | undefined)?.projectId;
  return {
    ...(config as ExpoConfig),
    name: brand.name,
    slug: brand.slug,
    scheme: brand.scheme,
    ios: {
      ...config.ios,
      bundleIdentifier: brand.bundleId,
      ...(appleTeamId ? { appleTeamId } : {}),
    },
    web: { ...config.web, name: brand.name },
    plugins: [...(config.plugins ?? []), ['react-native-device-activity', { appGroup: brand.appGroup }]],
    ...(projectId
      ? { updates: { url: `https://u.expo.dev/${projectId}`, checkAutomatically: 'ON_LOAD', fallbackToCacheTimeout: 0 } }
      : {}),
  };
};
