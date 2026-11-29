// The OTA fingerprint must be the same before and after `expo prebuild` (EAS computes it after
// prebuild, the release workflow before). So:
//  - version numbers stay out (the build number changes on every build),
//  - the generated native folders (ios/, targets/) are ignored: they are made from app config,
//  - eas.json is skipped: the EAS build workflow adds submit settings to it before building.
// The Apple Team ID lives in app.json (not only in an env var) so every machine sees the same config.
/** @type {import('expo/fingerprint').Config} */
const { SourceSkips } = require('expo/fingerprint');

module.exports = {
  sourceSkips: SourceSkips.ExpoConfigVersions | SourceSkips.PackageJsonAndroidAndIosScriptsIfNotContainRun | SourceSkips.EasJson,
  ignorePaths: ['ios/**/*', 'ios', 'android/**/*', 'android', 'targets/**/*', 'targets'],
};
