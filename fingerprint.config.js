// The build number changes on every build (the release workflow passes it in so the Screen Time
// extensions match the app). It must not change the fingerprint, or no OTA update would ever fit.
/** @type {import('expo/fingerprint').Config} */
const { SourceSkips } = require('expo/fingerprint');

module.exports = {
  sourceSkips: SourceSkips.ExpoConfigVersions,
};
