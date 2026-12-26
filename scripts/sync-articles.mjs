import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

const DATA_DIR = path.join(ROOT_DIR, "data");
const ARTICLES_JSON = path.join(DATA_DIR, "articles.json");
const NEW_ARTICLES_JSON = path.join(DATA_DIR, "new-articles.json");
const NORMALIZED_JSON = path.join(DATA_DIR, "articles.normalized.json");
const OUT_DIR = path.join(ROOT_DIR, "dist-articles");

function normalizeImgPath(imgPath = "") {
  const trimmed = String(imgPath).trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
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
    ${article.img ? `<img src="${escapeHtml(normalizeImgPath(article.img))}" alt="${escapeHtml(article.title)}" />` : ""}
    ${sectionsHtml}
  </article>
</body>
</html>
`;
}

async function readJsonArrayIfExists(filePath) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error(`الملف ${path.basename(filePath)} يجب أن يكون مصفوفة مقالات.`);
    }
    return parsed;
  } catch (err) {
    if (err && err.code === "ENOENT") return [];
    throw err;
  }
}

async function main() {
  const baseArticles = await readJsonArrayIfExists(ARTICLES_JSON);
  const newArticles = await readJsonArrayIfExists(NEW_ARTICLES_JSON);

  const merged = [...newArticles, ...baseArticles];
  if (merged.length === 0) {
    throw new Error("لم يتم العثور على مقالات في articles.json أو new-articles.json.");
  }

  const bySlug = new Map();

  merged.forEach((item, idx) => {
    const slug = String(item.slug || "").trim();
    if (!slug) {
      throw new Error(`المقال رقم ${idx} يفتقد إلى slug.`);
    }

    const img = String(item.img || "").trim();
    const fallbackImg = String(item.fallbackImg || item.img || "").trim();

    bySlug.set(slug, {
      slug,
      cat: item.cat ?? "",
      title: item.title ?? "",
      publishedAt: item.publishedAt ?? "",
      desc: item.desc ?? "",
      img,
      fallbackImg,
      sections: Array.isArray(item.sections) ? item.sections : [],
    });
  });

  const normalized = Array.from(bySlug.values());

  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.writeFile(ARTICLES_JSON, JSON.stringify(normalized, null, 2), "utf8");
  await fs.writeFile(NORMALIZED_JSON, JSON.stringify(normalized, null, 2), "utf8");

  for (const article of normalized) {
    const outPath = path.join(OUT_DIR, `${article.slug}.html`);
    await fs.writeFile(outPath, renderArticleHtml(article), "utf8");
  }

  console.log(`تمت مزامنة ${normalized.length} مقالاً وحفظها في ${ARTICLES_JSON} و ${NORMALIZED_JSON}`);
}

main().catch((err) => {
  console.error("خطأ:", err.message);
  process.exitCode = 1;
});
