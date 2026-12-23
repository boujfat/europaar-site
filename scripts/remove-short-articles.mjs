import fs from 'node:fs';
import path from 'node:path';

const FILE_PATH = path.resolve('data/articles.json');

const REMOVE_SLUGS = new Set([
  'eu-india-free-trade-agreement-2026',
  'morocco-kfw-500m-loans-water-climate-women-enterprises-2026',
  'porto-zamora-municipal-housing-2026',
  'morocco-ambassador-zainab-benthila-israel-2026',
  'france-cheque-energie-2026-demande-31-decembre',
  'san-sebastian-withdraws-world-cup-2030-costs-fifa-conditions',
  'spain-pp-vox-government-formation-talks-program-priorities-2026',
  'cas-tas-verdict-senegal-appeal-afcon-2025-final'
]);

const raw = fs.readFileSync(FILE_PATH, 'utf8');
const data = JSON.parse(raw);
const articles = Array.isArray(data) ? data : data.articles;

const beforeCount = articles.length;
const filtered = articles.filter((a) => !REMOVE_SLUGS.has(a?.slug));

if (Array.isArray(data)) {
  fs.writeFileSync(FILE_PATH, `${JSON.stringify(filtered, null, 2)}\n`, 'utf8');
} else {
  data.articles = filtered;
  fs.writeFileSync(FILE_PATH, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

console.log(JSON.stringify({ removedCount: beforeCount - filtered.length, remaining: filtered.length }, null, 2));
