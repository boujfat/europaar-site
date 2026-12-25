import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const INPUT_JSON = path.join(ROOT_DIR, "articles_3.json");
const OUT_DIR = path.join(ROOT_DIR, "dist-articles");
const NORMALIZED_JSON = path.join(ROOT_DIR, "articles_3.normalized.json");

function normalizeImgPath(imgPath = "") {
  const trimmed = String(imgPath).trim();
  if (!trimmed) return "";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function escapeHtml(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderArticleHtml(article) {
  const sectionsHtml = (article.sections || [])
    .map((sec) => {
      const heading = sec.heading ? `<h2>${escapeHtml(sec.heading)}</h2>` : "";
      const paras = (sec.paragraphs || [])
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join("\n");
      return `<section>\n${heading}\n${paras}\n</section>`;
    })
    .join("\n");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    datePublished: article.publishedAt,
    description: article.desc,
    image: article.img ? [article.img] : [],
  };

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(article.title)}</title>
  <meta name="description" content="${escapeHtml(article.desc)}" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <article>
    <header>
      <span class="cat">${escapeHtml(article.cat)}</span>
      <h1>${escapeHtml(article.title)}</h1>
      <time datetime="${escapeHtml(article.publishedAt)}">${escapeHtml(article.publishedAt)}</time>
    </header>
    ${article.img ? `<img src="${escapeHtml(article.img)}" alt="${escapeHtml(article.title)}" />` : ""}
    ${sectionsHtml}
  </article>
</body>
</html>
`;
}

async function main() {
  const raw = await fs.readFile(INPUT_JSON, "utf8");
  const data = JSON.parse(raw);

  if (!Array.isArray(data)) {
    throw new Error("articles_3.json يجب أن يكون مصفوفة مقالات.");
  }

  const seenSlugs = new Set();
  const normalized = data.map((item, idx) => {
    const slug = String(item.slug || "").trim();
    if (!slug) throw new Error(`المقال رقم ${idx} يفتقد إلى slug.`);
    if (seenSlugs.has(slug)) throw new Error(`تكرار في slug: ${slug}`);
    seenSlugs.add(slug);

    const img = normalizeImgPath(item.img);
    const fallbackImg = normalizeImgPath(item.fallbackImg || item.img);

    return {
      slug,
      cat: item.cat ?? "",
      title: item.title ?? "",
      publishedAt: item.publishedAt ?? "",
      desc: item.desc ?? "",
      img,
      fallbackImg,
      sections: Array.isArray(item.sections) ? item.sections : [],
    };
  });

  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.writeFile(NORMALIZED_JSON, JSON.stringify(normalized, null, 2), "utf8");

  for (const article of normalized) {
    const outPath = path.join(OUT_DIR, `${article.slug}.html`);
    await fs.writeFile(outPath, renderArticleHtml(article), "utf8");
  }

  console.log(`تم فحص وتوحيد ${normalized.length} مقالاً وتوليد صفحاتهم في ${OUT_DIR}`);
}

main().catch((err) => {
  console.error("خطأ:", err.message);
  process.exitCode = 1;
});
