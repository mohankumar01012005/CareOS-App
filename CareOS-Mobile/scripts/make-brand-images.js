/**
 * Draws the splash and website icon from the brand sheet ("CareOS logo-png"): ivory brackets and a
 * marigold heart on Care Blue. The app icon already exists; its shape is measured from there.
 * Run after changing the logo: node scripts/make-brand-images.js   (pngjs comes with Expo)
 */
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const IMAGES = path.join(__dirname, '../assets/images');
const mark = PNG.sync.read(fs.readFileSync(path.join(IMAGES, 'android-icon-foreground.png')));
const icon = PNG.sync.read(fs.readFileSync(path.join(IMAGES, 'icon.png')));

/** Average every source pixel under each target pixel (clean edges when making smaller). */
function resize(src, box, width, height, margin = 0) {
  const out = new PNG({ width, height });
  const inner = { w: width - 2 * margin, h: height - 2 * margin };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const x0 = box.x + ((x - margin) * box.w) / inner.w;
      const x1 = box.x + ((x + 1 - margin) * box.w) / inner.w;
      const y0 = box.y + ((y - margin) * box.h) / inner.h;
      const y1 = box.y + ((y + 1 - margin) * box.h) / inner.h;
      let [r, g, b, a, n] = [0, 0, 0, 0, 0];
      for (let sy = Math.floor(y0); sy < Math.max(y1, Math.floor(y0) + 1); sy++)
        for (let sx = Math.floor(x0); sx < Math.max(x1, Math.floor(x0) + 1); sx++) {
          n++;
          if (sx < 0 || sy < 0 || sx >= src.width || sy >= src.height) continue;
          const i = (sy * src.width + sx) * 4;
          const alpha = src.data[i + 3];
          r += src.data[i] * alpha;
          g += src.data[i + 1] * alpha;
          b += src.data[i + 2] * alpha;
          a += alpha;
        }
      const o = (y * width + x) * 4;
      if (a) out.data.set([r / a, g / a, b / a, a / n].map(Math.round), o);
    }
  return out;
}

/** The square around everything that is not transparent. */
function bounds(img) {
  let [x0, y0, x1, y1] = [img.width, img.height, 0, 0];
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++)
      if (img.data[(y * img.width + x) * 4 + 3] > 8) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
  const size = Math.max(x1 - x0, y1 - y0) + 1;
  return { x: (x0 + x1 + 1 - size) / 2, y: (y0 + y1 + 1 - size) / 2, w: size, h: size };
}

const save = (name, img) => fs.writeFileSync(path.join(IMAGES, name), PNG.sync.write(img));

save('splash-icon.png', resize(mark, bounds(mark), 480, 480));
// Small icons use the middle of the app icon, so the mark is still readable at 16 px.
save('favicon.png', resize(icon, { x: 172, y: 172, w: 680, h: 680 }, 48, 48));
console.log('splash-icon.png and favicon.png written');
