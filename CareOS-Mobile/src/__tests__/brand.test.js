/* global __dirname, describe, it, expect */
const fs = require('fs');
const path = require('path');

const app = require('../../app.json');

const root = path.join(__dirname, '../..');
const size = (file) => {
  const b = fs.readFileSync(path.join(root, file));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('icon and splash screen', () => {
  const splash = app.expo.plugins.find((p) => p[0] === 'expo-splash-screen')[1];

  it('uses files that exist, square and big enough', () => {
    const { icon, ios, android } = app.expo;
    for (const f of [icon, ios.icon, android.adaptiveIcon.foregroundImage, android.adaptiveIcon.backgroundImage, android.adaptiveIcon.monochromeImage]) {
      expect(size(f)).toEqual([1024, 1024]);
    }
    for (const f of [splash.image, splash.dark.image]) {
      const [w, h] = size(f);
      expect(w).toBe(h);
      expect(w).toBeGreaterThanOrEqual(420); // 140 dp on the sharpest phones
    }
  });

  it('opens in the same blue as the app icon (brand sheet)', () => {
    expect(splash.backgroundColor).toBe(app.expo.android.adaptiveIcon.backgroundColor);
  });
});

describe('one look on every screen', () => {
  const files = [];
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.tsx')) files.push(p);
    });
  walk(path.join(root, 'src'));

  it('takes colours from the theme, so dark mode always works', () => {
    // Drawings, the widget (it cannot import), the photo page, the logo animation and see-through black behind pop-ups may have their own.
    const own = /illustrations|WelcomeIllustration|LandingImage|LogoIntro|widgets.tsx/;
    const bad = files
      .filter((f) => !own.test(f))
      .flatMap((f) => (fs.readFileSync(f, 'utf8').match(/'(#[0-9a-fA-F]{6}|rgba\([^)]*\))'/g) ?? []).map((c) => [path.basename(f), c]))
      .filter(([, c]) => !c.startsWith("'rgba(0,0,0"));
    expect(bad).toEqual([]);
  });
});
