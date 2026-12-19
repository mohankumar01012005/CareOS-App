/**
 * Copies the Terms & Privacy text (English + Hindi) and its date to the website, so both always say the same.
 *   npm run legal:export            (website expected at ../../CareOs/client)
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const version = /LEGAL_VERSION = '(\d{4}-\d{2}-\d{2})'/.exec(read('src/features/legal/sections.ts'))[1];
const text = (lang) => JSON.parse(read(`src/i18n/locales/${lang}.json`)).legal;

const out = path.join(root, '..', '..', 'CareOs', 'client', 'src', 'content', 'legal.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ version, en: text('en'), hi: text('hi') }, null, 2) + '\n');
console.log(`Terms & Privacy ${version} written to ${out}`);
