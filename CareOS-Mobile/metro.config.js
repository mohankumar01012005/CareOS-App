const { getDefaultConfig } = require('expo/metro-config');

// Only while developing (`expo start`), never when a build or an app update is made.
if (process.argv.includes('start') && !process.env.CI && !process.env.EAS_BUILD) {
  require('./scripts/emulator-link').keepLinked(process.env.EXPO_PUBLIC_API_URL);
}

module.exports = getDefaultConfig(__dirname);
