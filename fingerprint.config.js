// The OTA fingerprint must be the same before and after `expo prebuild` (EAS computes it after
// prebuild, the release workflow before). So:
//  - version numbers stay out (the build number changes on every build),
//  - the generated native folders (ios/, targets/) are ignored: they are made from app config.
/** @type {import('expo/fingerprint').Config} */
const { SourceSkips } = require('expo/fingerprint');

module.exports = {
  sourceSkips: SourceSkips.ExpoConfigVersions | SourceSkips.PackageJsonAndroidAndIosScriptsIfNotContainRun,
  ignorePaths: ['ios/**/*', 'ios', 'android/**/*', 'android', 'targets/**/*', 'targets'],
};
