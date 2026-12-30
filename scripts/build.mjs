```javascript
import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = 'https://europaarabi.com';
const GA_ID = 'G-H81RXHXV2G';
const ADSENSE_CLIENT = 'ca-pub-9376989417222429';
const dataPath = path.resolve('data/articles.json');
const outDir = path.resolve('articles');

const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const articles = Array.isArray(raw) ? raw : (raw.articles || []);

fs.mkdirSync(outDir, { recursive: true });

const OFFICIAL_LINKS = [
  { pattern: 'eures.europa.eu', url: 'https://eures.europa.eu' },
  { pattern: 'siisl.lavoro.gov.it', url: 'https://siisl.lavoro.gov.it' },
  { pattern: 'integrazionemigranti.gov.it', url: 'https://integrazionemigranti.gov.it' },
  { pattern: 'lavoro.gov.it', url: 'https://www.lavoro.gov.it' }
];

const escapeHtml = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const linkifyEscapedText = (escapedText = '') => {
  let out = escapedText;
  for (const { pattern, url } of OFFICIAL_LINKS) {
    const escapedPattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?<!href=")(?<!>)(?:https?:\\/\\/)?${escapedPattern}(?!<\\/a>)`, 'gi');
    out = out.replace(
      regex,
      `<a href="${url}" target="_blank" rel="noopener noreferrer">${pattern}</a>`
    );
  }
  return out;
};

const toSiteImgSrc = (img, fallback = '/images/logo.jpg') => {
  const candidate = String(img || fallback || '/images/logo.jpg').trim();
  if (/^https?:\/\//i.test(candidate)) return candidate;
  return `/${candidate.replace(/^\/+/, '')}`;
};

const toAbsUrl = (src) =>
  /^https?:\/\//i.test(src) ? src : `${SITE_URL}/${String(src).replace(/^\/+/, '')}`;

const formatArabicDate = (value = '') => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('ar', {
    dateStyle: 'long'
  }).format(d);
};

const toIsoDate = (value = '') => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
};

const normalizeComparableText = (text = '') =>
  String(text).replace(/\s+/g, ' ').trim();

const estimateReadMinutes = (art) => {
  const parts = [art.title || '', art.desc || ''];
  for (const sec of art.sections || []) {
    if (!sec) continue;
    if (sec.text) parts.push(sec.text);
    if (Array.isArray(sec.items)) parts.push(...sec.items);
  }
  const words = parts.join(' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
};

const renderSections = (sections = []) => {
  const blocks = [];
  let prevParagraphNorm = '';

  for (const sec of sections || []) {
    if (!sec) continue;

    if (sec.type === 'h3') {
      const heading = normalizeComparableText(sec.text || '');
      if (!heading) continue;
      blocks.push(`<h3>${escapeHtml(heading)}</h3>`);
      continue;
    }

    if (sec.type === 'ul' && Array.isArray(sec.items)) {
      const itemsHtml = sec.items
        .map((item) => normalizeComparableText(item))
        .filter(Boolean)
        .map((item) => `  <li>${linkifyEscapedText(escapeHtml(item))}</li>`)
        .join('\n');
      if (itemsHtml) {
        blocks.push(`<ul>\n${itemsHtml}\n</ul>`);
      }
      prevParagraphNorm = '';
      continue;
    }

    const pText = normalizeComparableText(sec.text || '');
    if (!pText || pText === prevParagraphNorm) continue;
    prevParagraphNorm = pText;
    blocks.push(`<p>${linkifyEscapedText(escapeHtml(pText))}</p>`);
  }

  return blocks.join('\n\n');
};

const getRelatedArticles = (current, all) => {
  const others = all.filter((a) => a && a.slug && a.slug !== current.slug);
  const sameCat = others.filter((a) => a.cat === current.cat);
  const rest = others.filter((a) => a.cat !== current.cat);
  return [...sameCat, ...rest].slice(0, 3);
};

const fallbackLogoSrc = '/images/logo.jpg';
const fallbackLogoAbs = `${SITE_URL}/images/logo.jpg`;
const validArticles = articles.filter((a) => a && a.slug && String(a.slug).trim());

for (const art of validArticles) {
  const slug = String(art.slug).trim();
  const url = `${SITE_URL}/articles/${slug}.html`;
  const coverSrc = toSiteImgSrc(art.img, art.fallbackImg || fallbackLogoSrc);
  const fallbackSrc = toSiteImgSrc(art.fallbackImg, fallbackLogoSrc);
  const coverAbs = toAbsUrl(coverSrc);
  const title = String(art.title || '').trim();
  const desc = String(art.desc || '').trim();
  const cat = String(art.cat || 'أخبار').trim();
  const dateText = formatArabicDate(art.publishedAt || '');
  const readMins = estimateReadMinutes(art);
  const related = getRelatedArticles(art, validArticles);

  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: title,
    description: desc,
    image: [coverAbs],
    datePublished: art.publishedAt || '',
    dateModified: art.publishedAt || '',
    articleSection: cat,
    mainEntityOfPage: url,
    url,
    author: {
      '@type': 'Organization',
      name: 'أوروبا بالعربية',
      url: `${SITE_URL}/`
    },
    publisher: {
      '@type': 'Organization',
      name: 'أوروبا بالعربية',
      url: `${SITE_URL}/`,
      logo: { '@type': 'ImageObject', url: fallbackLogoAbs }
    }
  }).replace(/</g, '\\u003c');

  const relatedHtml = related
    .map((rel) => {
      const relSlug = String(rel.slug).trim();
      const relSrc = toSiteImgSrc(rel.img, rel.fallbackImg || fallbackLogoSrc);
      const relFallback = toSiteImgSrc(rel.fallbackImg, fallbackLogoSrc);
      return `          <a class="related-item" href="/articles/${escapeHtml(relSlug)}.html">
            <div class="related-info">
              <span class="related-cat">${escapeHtml(rel.cat || 'أخبار')}</span>
              <span class="related-title">${escapeHtml(rel.title || '')}</span>
            </div>
            <img class="related-thumb" loading="lazy" src="${escapeHtml(relSrc)}" alt="${escapeHtml(rel.title || '')}" onerror="this.onerror=null;this.src='${escapeHtml(relFallback)}';">
          </a>`;
    })
    .join('\n\n');

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="description" content="${escapeHtml(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="أوروبا بالعربية">
<meta property="og:locale" content="ar_AR">
<meta property="og:type" content="article">
<meta property="og:title" content="${escapeHtml(title)} | أوروبا بالعربية">
<meta property="og:description" content="${escapeHtml(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${escapeHtml(coverAbs)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)} | أوروبا بالعربية">
<meta name="twitter:description" content="${escapeHtml(desc)}">
<meta name="twitter:image" content="${escapeHtml(coverAbs)}">
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${GA_ID}');
</script>
<script type="application/ld+json">${schema}</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>
<title>${escapeHtml(title)} | أوروبا بالعربية</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&display=swap">
<link rel="icon" type="image/jpeg" href="${fallbackLogoSrc}">
<style>
:root {
  --bg: #080f25;
  --card: #14213b;
  --blue: #0645c5;
  --light: #62a5ff;
  --white: #f5f7ff;
  --muted: #9aaac3;
  --border: #293852;
  --accent: #58cba6;
  --gold: #ffcf24;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--white);
  font-family: 'Cairo', sans-serif;
  line-height: 1.75;
}
header { position: sticky; top: 0; z-index: 40; background: #0b1633; border-bottom: 1px solid var(--border); }
.top { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 6px 5%; font-size: 11.5px; color: #cfe0ff; background: #070e22; border-bottom: 1px solid rgba(41, 56, 82, 0.55); }
.main-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 5%; background: linear-gradient(180deg, #0d1a3d 0%, #09122b 100%); }
.menu-btn { width: 40px; height: 40px; flex-shrink: 0; border-radius: 10px; background: #172748; color: var(--white); border: 1px solid #324669; font-size: 19px; font-weight: 800; display: grid; place-items: center; cursor: pointer; }
.brand-center { flex: 1; display: flex; align-items: center; justify-content: center; text-decoration: none; color: inherit; min-width: 0; text-align: center; }
.brand-center h1 { font-size: 20px; line-height: 1.2; margin: 0; font-weight: 900; color: #ffffff; }
.brand-center h1 span { color: var(--light); }
.logo-icon { background: #ffffff; color: #0b1633; border-radius: 50%; width: 42px; height: 42px; flex-shrink: 0; overflow: hidden; display: grid; place-items: center; border: 2px solid rgba(255, 255, 255, 0.9); font-weight: 900; font-size: 12px; text-decoration: none; }
.logo-icon img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cat-bar { background: #ffffff; color: #0d172a; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #cbd5e1; display: flex; align-items: center; gap: 5px; padding: 5px 4%; overflow-x: auto; scrollbar-width: none; }
.cat-bar::-webkit-scrollbar { display: none; }
.cat-pill { background: transparent; color: #0f172a; border: 0; border-radius: 7px; padding: 4px 10px; font-size: 12px; font-weight: 800; white-space: nowrap; display: inline-flex; align-items: center; gap: 5px; text-decoration: none; }
.cat-pill::before { content: "▪"; color: #2589e8; font-size: 11px; }
.cat-pill.active { background: var(--blue); color: #ffffff; }
.cat-pill.active::before { color: var(--gold); }

.drawer-menu { display: none; position: fixed; inset: 0; z-index: 60; background: #0d172d; overflow-y: auto; padding: 14px 5% 28px; }
.drawer-menu.open { display: block; }
.drawer-topbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-bottom: 12px; margin-bottom: 14px; border-bottom: 1px solid var(--border); }
.drawer-search-box { background: #14213b; border: 1px solid #2e436c; border-radius: 13px; padding: 10px 12px; margin-bottom: 14px; max-width: 420px; }
.drawer-search-label { display: block; font-size: 12.5px; font-weight: 800; color: #ffffff; margin-bottom: 7px; text-align: right; }
.drawer-search-pill { display: flex; align-items: center; gap: 6px; background: #0b1428; border: 1.5px solid var(--light); border-radius: 999px; padding: 4px 6px 4px 10px; }
.drawer-search-go { width: 32px; height: 32px; border-radius: 50%; border: 0; background: var(--blue); color: #ffffff; font-size: 14px; font-weight: 900; display: grid; place-items: center; flex-shrink: 0; cursor: pointer; }
.drawer-search-input { flex: 1; min-width: 0; background: transparent; border: 0; color: var(--white); font-size: 13px; font-weight: 600; outline: none; padding: 4px; text-align: right; }
.drawer-title { font-size: 12.5px; font-weight: 800; color: var(--light); margin: 10px 0 8px; text-align: right; }
.drawer-nav { display: flex; flex-direction: column; gap: 2px; max-width: 420px; }
.drawer-nav a { color: #e6eeff; border-bottom: 1px solid rgba(41, 56, 82, 0.7); padding: 11px 4px; font-weight: 700; font-size: 13.5px; text-decoration: none; display: flex; align-items: center; justify-content: space-between; }

.container {
  width: 92%;
  max-width: 920px;
  margin: 20px auto 36px;
}
.article-card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 18px;
  overflow: hidden;
}
.article-cover {
  width: 100%;
  aspect-ratio: 16 / 9;
  height: auto;
  object-fit: cover;
  object-position: center 20%;
  display: block;
}
@media (max-width: 600px) {
  .container { width: 100%; margin: 0 auto 30px; }
  .article-card { border-left: 0; border-right: 0; border-radius: 0; }
  .article-cover { aspect-ratio: 16 / 10; }
}
.article-body { padding: 24px 22px 28px; }
@media (min-width: 768px) { .article-body { padding: 28px 34px 32px; } }
.article-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; }
.category { color: var(--accent); font-size: 12.5px; font-weight: 800; }
.article-title { margin: 0 0 12px; font-size: clamp(21px, 3.2vw, 29px); line-height: 1.5; font-weight: 900; }
.article-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  color: var(--muted);
  padding-bottom: 14px;
  margin-bottom: 18px;
  border-bottom: 1px solid rgba(41, 56, 82, 0.85);
}
.read-badge {
  background: rgba(98, 165, 255, 0.12);
  color: var(--light);
  border: 1px solid rgba(98, 165, 255, 0.25);
  padding: 2px 10px;
  border-radius: 20px;
  font-weight: 700;
}
.article-content { color: #dce5f7; font-size: 16px; line-height: 1.95; overflow-wrap: anywhere; }
.article-content p { margin: 0 0 16px; }
.article-content a {
  color: var(--light);
  text-decoration: underline;
  text-underline-offset: 3px;
  font-weight: 700;
}
.article-content a:hover { color: var(--accent); }
.article-content h3 {
  color: var(--light);
  font-size: 18.5px;
  font-weight: 800;
  margin: 26px 0 12px;
  padding-right: 10px;
  border-right: 3px solid var(--accent);
}
.article-content ul { margin: 0 0 18px; padding-right: 22px; }
.article-content li { margin-bottom: 10px; color: #e6eeff; }
.share-row { margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--border); display: flex; flex-wrap: wrap; gap: 10px; }
.share-btn {
  background: var(--blue);
  color: #fff;
  border: 0;
  padding: 9px 17px;
  border-radius: 10px;
  font-family: inherit;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}
.related-section { margin-top: 26px; padding-top: 18px; border-top: 1px solid var(--border); }
.related-heading { color: var(--light); font-size: 16.5px; font-weight: 800; margin: 0 0 12px; }
.related-list { display: flex; flex-direction: column; gap: 10px; }
.related-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: #101b33;
  border: 1px solid var(--border);
  border-radius: 13px;
  padding: 10px 12px;
  text-decoration: none;
  color: var(--white);
  transition: border-color 0.2s;
}
.related-item:hover { border-color: var(--light); }
.related-info { flex: 1; }
.related-cat { display: block; color: var(--accent); font-size: 11px; font-weight: 800; margin-bottom: 2px; }
.related-title { display: block; font-size: 13px; font-weight: 700; line-height: 1.5; color: #f0f4ff; }
.related-thumb { width: 60px; height: 60px; border-radius: 9px; object-fit: cover; flex-shrink: 0; }
footer { padding: 26px 5%; text-align: center; background: #101a32; color: var(--muted); font-size: 12.5px; border-top: 1px solid var(--border); }
.footer-links { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; margin: 12px 0; }
.footer-links a { color: #dbe7ff; text-decoration: none; padding: 4px 10px; font-size: 12.5px; font-weight: 700; }

.ad-slot-wrap { display: none; margin: 0; padding: 0; background: transparent; border: 0; border-radius: 14px; text-align: center; overflow: hidden; }
.ad-slot-wrap.ad-filled { display: block; margin: 20px 0; padding: 10px 12px 12px; background: rgba(16, 27, 52, 0.72); border: 1px dashed rgba(98, 165, 255, 0.25); min-height: 110px; }
.ad-slot-label { font-size: 10.5px; color: var(--muted); margin-bottom: 6px; display: block; }
</style>
</head>
<body>

<header id="mainSiteHeader">
  <div class="top">
    <span id="articleDateTop">${escapeHtml(dateText)}</span>
    <span>🌐 الصفحة الإخبارية الرسمية</span>
  </div>
  <div class="main-header">
    <button class="menu-btn" id="menuToggleBtn" type="button" aria-label="فتح القائمة" aria-expanded="false">☰</button>
    <a href="/" class="brand-center" aria-label="العودة إلى الصفحة الرئيسية">
      <h1>أوروبا <span>بالعربية</span></h1>
    </a>
    <a href="/" aria-label="شعار أوروبا بالعربية" class="logo-icon">
      <img src="${fallbackLogoSrc}" alt="شعار أوروبا بالعربية" onerror="this.parentElement.textContent='EU';">
    </a>
  </div>
  <div class="cat-bar" aria-label="الأقسام الرئيسية">
    <a class="cat-pill" href="/">الرئيسية</a>
    <a class="cat-pill${cat === 'الهجرة والإقامة' ? ' active' : ''}" href="/?cat=${encodeURIComponent('الهجرة والإقامة')}">الهجرة والإقامة</a>
    <a class="cat-pill${cat === 'العمل' ? ' active' : ''}" href="/?cat=${encodeURIComponent('العمل')}">العمل</a>
    <a class="cat-pill${cat === 'السياسة والاقتصاد' ? ' active' : ''}" href="/?cat=${encodeURIComponent('السياسة والاقتصاد')}">السياسة والاقتصاد</a>
    <a class="cat-pill${cat === 'الرياضة' ? ' active' : ''}" href="/?cat=${encodeURIComponent('الرياضة')}">الرياضة</a>
    <a class="cat-pill${cat === 'المجتمع' ? ' active' : ''}" href="/?cat=${encodeURIComponent('المجتمع')}">المجتمع</a>
  </div>
</header>

<div class="drawer-menu" id="drawerMenu" aria-hidden="true">
  <div class="drawer-topbar">
    <a href="/" class="drawer-brand">أوروبا <span>بالعربية</span></a>
    <button type="button" class="drawer-close-btn" id="drawerCloseBtn" aria-label="إغلاق القائمة">✕</button>
  </div>
  <div class="drawer-search-box">
    <label class="drawer-search-label" for="articleDrawerSearch">ابحث في أوروبا بالعربية</label>
    <form class="drawer-search-pill" id="articleDrawerSearchForm">
      <button type="submit" class="drawer-search-go" aria-label="تنفيذ البحث">🔍</button>
      <input class="drawer-search-input" id="articleDrawerSearch" type="search" autocomplete="off" enterkeyhint="search" placeholder="ابحث...">
    </form>
  </div>
  <div class="drawer-title">التصنيفات</div>
  <nav class="drawer-nav">
    <a href="/">جميع الأخبار <span>›</span></a>
    <a href="/?cat=${encodeURIComponent('الهجرة والإقامة')}">الهجرة والإقامة <span>›</span></a>
    <a href="/?cat=${encodeURIComponent('العمل')}">العمل <span>›</span></a>
    <a href="/?cat=${encodeURIComponent('السياسة والاقتصاد')}">السياسة والاقتصاد <span>›</span></a>
    <a href="/?cat=${encodeURIComponent('الرياضة')}">الرياضة <span>›</span></a>
    <a href="/?cat=${encodeURIComponent('المجتمع')}">المجتمع <span>›</span></a>
    <a href="/about.html">من نحن <span>›</span></a>
    <a href="/privacy.html">سياسة الخصوصية <span>›</span></a>
    <a href="/contact.html">اتصل بنا <span>›</span></a>
  </nav>
</div>

<main class="container" id="articleMainContent">
  <article class="article-card">
    <img class="article-cover" src="${escapeHtml(coverSrc)}" alt="${escapeHtml(title)}" onerror="this.onerror=null;this.src='${escapeHtml(fallbackSrc)}';">

    <div class="article-body">
      <div class="article-top">
        <span class="category">${escapeHtml(cat)}</span>
      </div>
      <h1 class="article-title">${escapeHtml(title)}</h1>
      <div class="article-meta">
        <span>🕒 نُشر: ${escapeHtml(dateText)}</span>
        <span class="read-badge">⏱️ ${readMins} دقائق قراءة</span>
      </div>

      <div class="article-content">
${renderSections(art.sections)}
      </div>

      <div class="ad-slot-wrap" aria-label="مساحة إعلانية">
        <span class="ad-slot-label">إعلان</span>
        <ins class="adsbygoogle"
             style="display:block"
             data-ad-client="${ADSENSE_CLIENT}"
             data-ad-format="auto"
             data-full-width-responsive="true"></ins>
      </div>

      <div class="share-row">
        <button class="share-btn" type="button" onclick="sharePage()">مشاركة الخبر</button>
      </div>

      <section class="related-section">
        <h2 class="related-heading">📌 أخبار ومواضيع ذات صلة</h2>
        <div class="related-list">
${relatedHtml}
        </div>
      </section>
    </div>
  </article>
</main>

<footer id="articleFooter">
  <div>أوروبا بالعربية — أخبار الهجرة والإقامة والعمل والسياسة والاقتصاد والرياضة في أوروبا.</div>
  <div class="footer-links">
    <a href="/about.html">من نحن</a>
    <a href="/privacy.html">سياسة الخصوصية</a>
    <a href="/contact.html">اتصل بنا</a>
  </div>
  <div>جميع الحقوق محفوظة © 2026 أوروبا بالعربية</div>
</footer>

<script>
function toggleDrawer(forceState) {
  const drawer = document.getElementById('drawerMenu');
  const btn = document.getElementById('menuToggleBtn');
  const mainEl = document.getElementById('articleMainContent');
  const footerEl = document.getElementById('articleFooter');
  if (!drawer || !btn) return;
  const shouldOpen = typeof forceState === 'boolean' ? forceState : !drawer.classList.contains('open');
  drawer.classList.toggle('open', shouldOpen);
  drawer.setAttribute('aria-hidden', shouldOpen ? 'false' : 'true');
  document.body.style.overflow = shouldOpen ? 'hidden' : '';
  if (mainEl) mainEl.style.display = shouldOpen ? 'none' : '';
  if (footerEl) footerEl.style.display = shouldOpen ? 'none' : '';
  btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
  btn.textContent = shouldOpen ? '✕' : '☰';
  if (shouldOpen) setTimeout(() => document.getElementById('articleDrawerSearch')?.focus(), 60);
}

document.getElementById('menuToggleBtn')?.addEventListener('click', () => toggleDrawer());
document.getElementById('drawerCloseBtn')?.addEventListener('click', () => toggleDrawer(false));
document.getElementById('articleDrawerSearchForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = (document.getElementById('articleDrawerSearch')?.value || '').trim();
  window.location.href = q ? '/?q=' + encodeURIComponent(q) : '/';
});

document.querySelectorAll('.ad-slot-wrap').forEach(wrap => {
  const ins = wrap.querySelector('ins.adsbygoogle');
  if (!ins) return;
  const syncAdState = () => {
    const status = ins.getAttribute('data-ad-status');
    const hasFilledAd = status === 'filled' || (status !== 'unfilled' && ins.offsetHeight > 40);
    wrap.classList.toggle('ad-filled', hasFilledAd);
  };
  if ('MutationObserver' in window) {
    new MutationObserver(syncAdState).observe(ins, {
      attributes: true,
      attributeFilter: ['data-ad-status', 'style']
    });
  }
  try {
    if (!ins.getAttribute('data-adsbygoogle-status')) {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    }
  } catch (_) {}
  setTimeout(syncAdState, 1200);
});

function sharePage() {
  const shareData = { title: document.title, url: window.location.href };
  if (navigator.share) {
    navigator.share(shareData).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(window.location.href).then(() => alert('تم نسخ رابط الخبر.'));
  }
}
</script>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, `${slug}.html`), html, 'utf8');
}

const urls = [
  `  <url><loc>${SITE_URL}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>`,
  `  <url><loc>${SITE_URL}/about</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>`,
  `  <url><loc>${SITE_URL}/privacy</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>`,
  `  <url><loc>${SITE_URL}/contact</loc><changefreq>monthly</changefreq><priority>0.5</priority></url>`,
  ...validArticles.map((a) => {
    const slug = String(a.slug).trim();
    const lastmod = toIsoDate(a.publishedAt || '');
    const lastmodTag = lastmod ? `<lastmod>${lastmod}</lastmod>` : '';
    return `  <url><loc>${SITE_URL}/articles/${slug}.html</loc>${lastmodTag}<changefreq>weekly</changefreq><priority>0.8</priority></url>`;
  })
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.resolve('sitemap.xml'), sitemap, 'utf8');
console.log(`Built ${validArticles.length} articles and updated sitemap.xml`);
```
