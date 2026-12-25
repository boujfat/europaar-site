import fs from 'node:fs';
import path from 'node:path';

const ARTICLES_PATH = path.resolve('data/articles.json');
const NEW_ARTICLES_PATH = path.resolve('data/new-articles.json');
const MIN_WORDS = 380;
const REQUIRED_FIELDS = ['slug', 'cat', 'title', 'publishedAt', 'desc', 'sections', 'img', 'fallbackImg'];
const VALID_CATEGORIES = new Set([
  'الهجرة والإقامة',
  'العمل',
  'السياسة والاقتصاد',
  'الرياضة',
  'المجتمع'
]);

const countWords = (article) => {
  const parts = [];
  for (const s of article.sections || []) {
    if (!s || typeof s !== 'object') continue;
    if (s.type === 'p' || s.type === 'h3') parts.push(s.text || '');
    if (s.type === 'ul' && Array.isArray(s.items)) parts.push(s.items.join(' '));
  }
  return parts.join(' ').trim().split(/\s+/).filter(Boolean).length;
};

const hasValidDisclaimer = (sections) => {
  if (!Array.isArray(sections) || sections.length < 2) return false;
  const prev = sections[sections.length - 2];
  const last = sections[sections.length - 1];
  const h3Ok =
    prev?.type === 'h3' &&
    typeof prev.text === 'string' &&
    (prev.text.includes('تنبيه') || prev.text.includes('إخلاء'));
  const pOk = last?.type === 'p' && typeof last.text === 'string' && last.text.trim().length > 0;
  return h3Ok && pOk;
};

const auditExistingArticles = (articles) => {
  const warnings = [];
  for (const a of articles) {
    const missing = REQUIRED_FIELDS.filter((f) => a?.[f] === undefined || a?.[f] === null || a?.[f] === '');
    if (missing.length) warnings.push({ slug: a?.slug || '(no-slug)', issue: `missing:${missing.join(',')}` });
    if (a?.cat && !VALID_CATEGORIES.has(a.cat)) {
      warnings.push({ slug: a?.slug || '(no-slug)', issue: `invalid_cat:${a.cat}` });
    }
  }
  if (warnings.length) {
    console.warn(JSON.stringify({ existingWarnings: warnings }, null, 2));
  }
};

const rawArticles = JSON.parse(fs.readFileSync(ARTICLES_PATH, 'utf8'));
const articles = Array.isArray(rawArticles) ? rawArticles : rawArticles.articles;
auditExistingArticles(articles);

if (!fs.existsSync(NEW_ARTICLES_PATH)) {
  console.error('Missing data/new-articles.json');
  process.exit(1);
}

const rawIncoming = JSON.parse(fs.readFileSync(NEW_ARTICLES_PATH, 'utf8'));
const incoming = Array.isArray(rawIncoming) ? rawIncoming : rawIncoming.articles || [];

const existingSlugs = new Set(articles.map((a) => a?.slug).filter(Boolean));
const accepted = [];
const rejected = [];

for (const item of incoming) {
  const reasons = [];

  for (const field of REQUIRED_FIELDS) {
    if (item?.[field] === undefined || item?.[field] === null || item?.[field] === '') {
      reasons.push(`missing_${field}`);
    }
  }

  if (item?.cat && !VALID_CATEGORIES.has(item.cat)) {
    reasons.push(`invalid_cat(${item.cat})`);
  }

  if (item?.slug && existingSlugs.has(item.slug)) {
    reasons.push('duplicate_slug');
  }

  if (!Array.isArray(item?.sections) || item.sections.length === 0) {
    reasons.push('empty_sections');
  } else {
    const words = countWords(item);
    if (words < MIN_WORDS) reasons.push(`short_body(${words}w)`);
    if (!hasValidDisclaimer(item.sections)) reasons.push('missing_or_misplaced_disclaimer');
  }

  if (reasons.length > 0) {
    rejected.push({ slug: item?.slug || '(no-slug)', reasons });
    continue;
  }

  existingSlugs.add(item.slug);
  accepted.push(item);
}

const merged = [...accepted, ...articles];

if (Array.isArray(rawArticles)) {
  fs.writeFileSync(ARTICLES_PATH, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
} else {
  rawArticles.articles = merged;
  fs.writeFileSync(ARTICLES_PATH, `${JSON.stringify(rawArticles, null, 2)}\n`, 'utf8');
}

console.log(
  JSON.stringify(
    {
      addedCount: accepted.length,
      rejectedCount: rejected.length,
      totalArticles: merged.length,
      rejected
    },
    null,
    2
  )
);
