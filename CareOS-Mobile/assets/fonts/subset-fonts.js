const fs = require('fs');
const path = require('path');
const subsetFont = require('subset-font');
const [srcDir, outDir] = process.argv.slice(2);
// Latin + punctuation/symbols, plus Devanagari (Hindi, Marathi) so Hindi text keeps the same weights as English.
const ranges = [[0x20, 0x7e], [0x900, 0x97f], [0xa8e0, 0xa8ff], [0x1cd0, 0x1cff], [0x25cc, 0x25cc], [0xa0, 0x17f], [0x2000, 0x206f], [0x2070, 0x209f], [0x20a0, 0x20cf], [0x2190, 0x21ff], [0x2713, 0x2717], [0x25b4, 0x25bf], [0xfffd, 0xfffd]];
let text = '';
for (const [a, b] of ranges) for (let c = a; c <= b; c++) text += String.fromCodePoint(c);
const files = { '400Regular/NotoSans_400Regular.ttf': 'NotoSans-Regular.ttf', '600SemiBold/NotoSans_600SemiBold.ttf': 'NotoSans-SemiBold.ttf', '700Bold/NotoSans_700Bold.ttf': 'NotoSans-Bold.ttf' };
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  for (const [src, out] of Object.entries(files)) {
    const input = fs.readFileSync(path.join(srcDir, src));
    const result = await subsetFont(input, text, { targetFormat: 'truetype' });
    fs.writeFileSync(path.join(outDir, out), result);
    console.log(out, Math.round(input.length / 1024) + 'KB ->', Math.round(result.length / 1024) + 'KB');
  }
})();
