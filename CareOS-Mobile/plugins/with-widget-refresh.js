/**
 * Android redraws a home screen widget only when the app says so, unless the widget asks for a
 * regular redraw. Ours must move on to the next medicine by itself, so ask for one every 30 minutes
 * (the shortest Android allows). expo-widgets has no setting for this and always writes 0.
 */
const fs = require('fs');
const path = require('path');
const { withFinalizedMod } = require('expo/config-plugins');

const EVERY_MS = 30 * 60 * 1000;

module.exports = (config) =>
  withFinalizedMod(config, [
    'android',
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      let changed = 0;
      for (const file of fs.readdirSync(dir)) {
        const full = path.join(dir, file);
        const xml = fs.readFileSync(full, 'utf8');
        if (!xml.includes('<appwidget-provider')) continue;
        fs.writeFileSync(full, xml.replace(/android:updatePeriodMillis="\d+"/, `android:updatePeriodMillis="${EVERY_MS}"`));
        changed++;
      }
      if (!changed) throw new Error('[CareOS] No home screen widgets found to set the refresh time for. Did expo-widgets change?');
      return cfg;
    },
  ]);
