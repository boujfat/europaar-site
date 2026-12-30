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
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--white);
  font-family: 'Cairo', sans-serif;
  line-height: 1.75;
}
header {
  background: #0b1633;
  border-bottom: 1px solid var(--border);
  padding: 14px 5%;
}
.header-top {
  max-width: 920px;
  margin: 0 auto 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.brand {
  text-decoration: none;
  color: #fff;
  font-size: 22px;
  font-weight: 900;
}
.brand span { color: var(--light); }
.nav-links {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}
.nav-links a {
  color: #dbe7ff;
  text-decoration: none;
  font-size: 13.5px;
  font-weight: 700;
}
.nav-links a:hover { color: var(--light); }
.container {
  width: 92%;
  max-width: 920px;
  margin: 24px auto 40px;
}
.article-card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 20px;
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
  .container { width: 100%; margin: 0 auto 32px; }
  .article-card { border-left: 0; border-right: 0; border-radius: 0; }
  .article-cover { aspect-ratio: 16 / 10; }
}
.article-body { padding: 26px 24px 30px; }
@media (min-width: 768px) { .article-body { padding: 30px 36px 34px; } }
.article-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
.category { color: var(--accent); font-size: 13px; font-weight: 800; }
.article-title { margin: 0 0 12px; font-size: clamp(22px, 3.2vw, 30px); line-height: 1.5; font-weight: 900; }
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
.share-row { margin-top: 24px; padding-top: 18px; border-top: 1px solid var(--border); display: flex; flex-wrap: wrap; gap: 10px; }
.share-btn {
  background: var(--blue);
  color: #fff;
  border: 0;
  padding: 10px 18px;
  border-radius: 10px;
  font-family: inherit;
  font-weight: 700;
  font-size: 13.5px;
  cursor: pointer;
}
.related-section { margin-top: 28px; padding-top: 20px; border-top: 1px solid var(--border); }
.related-heading { color: var(--light); font-size: 17px; font-weight: 800; margin: 0 0 14px; }
.related-list { display: flex; flex-direction: column; gap: 12px; }
.related-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: #101b33;
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 11px 13px;
  text-decoration: none;
  color: var(--white);
  transition: border-color 0.2s;
}
.related-item:hover { border-color: var(--light); }
.related-info { flex: 1; }
.related-cat { display: block; color: var(--accent); font-size: 11.5px; font-weight: 800; margin-bottom: 3px; }
.related-title { display: block; font-size: 13.5px; font-weight: 700; line-height: 1.55; color: #f0f4ff; }
.related-thumb { width: 64px; height: 64px; border-radius: 10px; object-fit: cover; flex-shrink: 0; }
footer { padding: 28px 5%; text-align: center; background: #101a32; color: var(--muted); font-size: 13px; border-top: 1px solid var(--border); }
.footer-links { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; margin: 12px 0; }
.footer-links a { color: #dbe7ff; text-decoration: none; padding: 4px 10px; font-size: 12.5px; font-weight: 700; }

/* إخفاء الصندوق الإعلاني الفارغ تلقائياً حتى يصل إعلان حقيقي من أدسنس */
.ad-slot-wrap {
  display: none;
  margin: 0;
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: 14px;
  text-align: center;
  overflow: hidden;
}
.ad-slot-wrap.ad-filled {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: 22px 0;
  padding: 10px 12px 12px;
  background: rgba(16, 27, 52, 0.72);
  border: 1px dashed rgba(98, 165, 255, 0.25);
  min-height: 118px;
}
.ad-slot-label { font-size: 10.5px; color: var(--muted); margin-bottom: 6px; display: block; }
.ad-slot-wrap ins.adsbygoogle { display: block; width: 100%; }
.ad-slot-wrap.ad-filled ins.adsbygoogle { min-height: 90px; }
</style>
</head>
<body>

<header>
  <div class="header-top">
    <a href="/" class="brand">أوروبا <span>بالعربية</span></a>
  </div>
  <nav class="nav-links">
    <a href="/">الرئيسية</a>
    <a href="/?cat=الهجرة والإقامة">الهجرة والإقامة</a>
    <a href="/?cat=العمل">العمل</a>
    <a href="/?cat=السياسة والاقتصاد">السياسة والاقتصاد</a>
    <a href="/?cat=الرياضة">الرياضة</a>
    <a href="/?cat=المجتمع">المجتمع</a>
  </nav>
</header>

<main class="container">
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

<footer>
  <div>أوروبا بالعربية — أخبار الهجرة والإقامة والعمل والسياسة والاقتصاد والرياضة في أوروبا.</div>
  <div class="footer-links">
    <a href="/about">من نحن</a>
    <a href="/privacy">سياسة الخصوصية</a>
    <a href="/contact">اتصل بنا</a>
  </div>
  <div>جميع الحقوق محفوظة © 2026 أوروبا بالعربية</div>
</footer>

<script>
function sharePage() {
  const shareData = { title: document.title, url: window.location.href };
  if (navigator.share) {
    navigator.share(shareData).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(window.location.href).then(() => alert('تم نسخ رابط الخبر.'));
  }
}

(function initAdVisibility() {
  document.querySelectorAll('.ad-slot-wrap').forEach((wrap) => {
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
})();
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
