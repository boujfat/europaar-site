import fs from 'node:fs';

const raw = JSON.parse(fs.readFileSync('data/articles.json', 'utf8'));
const articles = Array.isArray(raw) ? raw : raw.articles;

const seenSlugs = new Set();
const report = [];

for (const a of articles) {
  const issues = [];
  if (!a.slug || seenSlugs.has(a.slug)) issues.push('duplicate_or_missing_slug');
  seenSlugs.add(a.slug);

  if (!a.title || a.title.trim().length < 20) issues.push('short_or_missing_title');
  if (!a.desc || a.desc.trim().length < 60) issues.push('short_or_missing_desc');
  if (!Array.isArray(a.sections) || a.sections.length === 0) issues.push('empty_sections');

  const textParts = [];
  let hasFaq = false;
  let hasDisclaimer = false;

  for (const s of a.sections || []) {
    if (s.type === 'h3' && /أسئلة شائعة/.test(s.text || '')) hasFaq = true;
    if (s.type === 'h3' && /(تنبيه|إخلاء)/.test(s.text || '')) hasDisclaimer = true;
    if (s.type === 'p' || s.type === 'h3') textParts.push(s.text || '');
    if (s.type === 'ul' && Array.isArray(s.items)) textParts.push(s.items.join(' '));
  }

  const wordCount = textParts.join(' ').trim().split(/\s+/).filter(Boolean).length;
  if (wordCount < 380) issues.push(`short_body(${wordCount}w)`);
  if (!hasFaq) issues.push('missing_faq_h3');
  if (!hasDisclaimer) issues.push('missing_disclaimer_h3');
  if (/unsplash\.com/.test(a.img || '') || /unsplash\.com/.test(a.fallbackImg || '')) {
    issues.push('external_unsplash_img');
  }

  report.push({
    slug: a.slug,
    cat: a.cat,
    words: wordCount,
    issues: issues.join(', ') || 'OK'
  });
}

console.table(report);
