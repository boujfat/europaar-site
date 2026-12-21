import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://europaarabi.com';
const dataPath = path.resolve('data/articles.json');
const outDir = path.resolve('articles');

const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const articles = Array.isArray(raw) ? raw : (raw.articles || []);

fs.mkdirSync(outDir, { recursive: true });

const escapeHtml = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const toAbsUrl = (img = 'images/logo.jpg') =>
  /^https?:\/\//i.test(img) ? img : `${SITE_URL}/${String(img).replace(/^\//, '')}`;

const formatArabicDate = (value = '') => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('ar', {
    dateStyle: 'long',
    timeStyle: 'short'
  }).format(d);
};

const renderSections = (sections = []) =>
  sections
    .map((sec) => {
      if (!sec) return '';
      if (sec.type === 'h3') return `<h3>${escapeHtml(sec.text)}</h3>`;
      if (sec.type === 'ul' && Array.isArray(sec.items)) {
        return `<ul>${sec.items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`;
      }
      return sec.text ? `<p>${escapeHtml(sec.text)}</p>` : '';
    })
    .join('\n');

const fallbackLogo = `${SITE_URL}/images/logo.jpg`;

for (const art of articles) {
  if (!art || !art.slug) continue;
  const slug = String(art.slug).trim();
  const url = `${SITE_URL}/articles/${slug}.html`;
  const img = toAbsUrl(art.img || art.fallbackImg || 'images/logo.jpg');
  const desc = escapeHtml(art.desc || '');
  const title = escapeHtml(art.title || '');
  const dateText = formatArabicDate(art.publishedAt || '');

  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: art.title,
    description: art.desc || '',
    image: [img],
    datePublished: art.publishedAt || '',
    dateModified: art.publishedAt || '',
    articleSection: art.cat || 'أخبار',
    mainEntityOfPage: url,
    url,
    publisher: {
      '@type': 'Organization',
      name: 'أوروبا بالعربية',
      url: `${SITE_URL}/`,
      logo: { '@type': 'ImageObject', url: fallbackLogo }
    }
  }).replace(/</g, '\\u003c');

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} | أوروبا بالعربية</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="أوروبا بالعربية">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${escapeHtml(img)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${schema}</script>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;800;900&display=swap">
<style>
  body{margin:0;background:#080f25;color:#f5f7ff;font-family:'Cairo',sans-serif;line-height:1.85}
  .wrap{max-width:820px;margin:auto;padding:24px 5% 60px}
  .top{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}
  .top a{color:#62a5ff;text-decoration:none;font-weight:700}
  .hero{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:16px;margin-bottom:18px}
  h1{margin:0 0 12px;font-size:26px;line-height:1.45}
  .meta{color:#9aaac3;font-size:13px;margin-bottom:22px}
  .content h3{color:#62a5ff;margin:24px 0 8px}
  .content p,.content li{color:#dce5f7;font-size:16px}
</style>
</head>
<body>
  <main class="wrap">
    <div class="top">
      <a href="../index.html">← العودة إلى الرئيسية</a>
      <span>${escapeHtml(art.cat || '')}</span>
    </div>
    <img class="hero" src="${escapeHtml(img)}" alt="${title}" onerror="this.onerror=null;this.src='${escapeHtml(fallbackLogo)}';">
    <h1>${title}</h1>
    <div class="meta">${escapeHtml(dateText)}</div>
    <article class="content">${renderSections(art.sections)}</article>
  </main>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, `${slug}.html`), html, 'utf8');
}

const urls = [
  `  <url><loc>${SITE_URL}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
  ...articles
    .filter((a) => a && a.slug)
    .map(
      (a) => `  <url><loc>${SITE_URL}/articles/${String(a.slug).trim()}.html</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`
    )
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.resolve('sitemap.xml'), sitemap, 'utf8');
console.log(`Built ${articles.length} articles and updated sitemap.xml`);
