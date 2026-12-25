/**
 * Review sheet for one language: Hindi, or te / ta / kn as the last word (`… export te` → ../docs/telugu-review.csv).
 *
 *   node scripts/hindi-review.js export   → writes ../docs/hindi-review.csv (English + current Hindi)
 *   node scripts/hindi-review.js import   → reads that CSV back; every row with "Better Hindi" filled in
 *                                           replaces the Hindi text in src/i18n/locales/hi.json
 *
 * The reviewer opens the CSV in Excel / Google Sheets, marks "OK?" and writes corrections in
 * "Better Hindi". Keep {{name}}-style placeholders exactly as they are.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const EN = path.join(ROOT, 'src/i18n/locales/en.json');
const NAMES = { hi: 'Hindi', te: 'Telugu', ta: 'Tamil', kn: 'Kannada' };
const CODE = process.argv[3] ?? 'hi';
const NAME = NAMES[CODE];
if (!NAME) throw new Error(`Unknown language "${CODE}". Use one of: ${Object.keys(NAMES).join(', ')}`);
const HI = path.join(ROOT, `src/i18n/locales/${CODE}.json`);
const CSV = path.join(ROOT, `../docs/${NAME.toLowerCase()}-review.csv`);

const HEADER = ['#', 'Screen / area', 'Key (do not change)', 'English', `${NAME} now`, 'OK? (yes / no)', `Better ${NAME} (if no)`, 'Notes'];

function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') flatten(v, key, out);
    else out[key] = String(v);
  }
  return out;
}

function setPath(obj, key, value) {
  const parts = key.split('.');
  let node = obj;
  for (const p of parts.slice(0, -1)) node = node[p];
  node[parts.at(-1)] = value;
}

const quote = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;

/** Minimal CSV parser (quoted fields, "" escapes, newlines inside quotes). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',' || c === ';') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

const placeholders = (s) => (s.match(/{{\s*\w+\s*}}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort().join(',');

function exportSheet() {
  const en = flatten(JSON.parse(fs.readFileSync(EN, 'utf8')));
  const hi = flatten(JSON.parse(fs.readFileSync(HI, 'utf8')));
  const rows = [HEADER];
  let n = 0;
  for (const key of Object.keys(en)) {
    if (key.startsWith('dev.')) continue; // developer-only screens
    rows.push([++n, key.split('.')[0], key, en[key], hi[key] ?? '(missing)', '', '', '']);
  }
  fs.mkdirSync(path.dirname(CSV), { recursive: true });
  // BOM so Excel shows Hindi correctly.
  fs.writeFileSync(CSV, '﻿' + rows.map((r) => r.map(quote).join(',')).join('\r\n') + '\r\n');
  console.log(`Wrote ${n} lines to ${CSV}`);
}

function importSheet() {
  const rows = parseCsv(fs.readFileSync(CSV, 'utf8').replace(/^﻿/, ''));
  const head = rows.shift();
  const col = (name) => head.findIndex((h) => h.trim().toLowerCase().startsWith(name));
  const keyCol = col('key');
  const enCol = col('english');
  const betterCol = col('better hindi');
  if (keyCol < 0 || betterCol < 0) throw new Error('Could not find the "Key" and "Better Hindi" columns.');

  const hi = JSON.parse(fs.readFileSync(HI, 'utf8'));
  const flatHi = flatten(hi);
  let changed = 0;
  const problems = [];
  for (const r of rows) {
    const key = (r[keyCol] ?? '').trim();
    const better = (r[betterCol] ?? '').trim();
    if (!key || !better) continue;
    if (!(key in flatHi)) {
      problems.push(`${key}: unknown key (skipped)`);
      continue;
    }
    if (enCol >= 0 && placeholders(r[enCol] ?? '') !== placeholders(better)) {
      problems.push(`${key}: placeholders like {{name}} must stay the same (skipped): ${better}`);
      continue;
    }
    if (flatHi[key] !== better) {
      setPath(hi, key, better);
      changed++;
    }
  }
  fs.writeFileSync(HI, JSON.stringify(hi, null, 2) + '\n');
  console.log(`Updated ${changed} Hindi lines in ${HI}`);
  for (const p of problems) console.warn('  ! ' + p);
}

const cmd = process.argv[2];
if (cmd === 'export') exportSheet();
else if (cmd === 'import') importSheet();
else console.log('Usage: node scripts/hindi-review.js export|import');
