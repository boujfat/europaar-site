import fs from 'node:fs';
import path from 'node:path';

const dataPath = path.resolve('data/articles.json');
const raw = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const isWrapped = !Array.isArray(raw) && Array.isArray(raw.articles);
const articles = isWrapped ? raw.articles : raw;

const DEFAULT_FALLBACK_IMG = 'images/logo.jpg';
const VALID_TYPES = new Set(['p', 'h3', 'ul']);

let removedSectionsCount = 0;
let fixedFallbackCount = 0;
let fixedTyposCount = 0;

const fixText = (value) => {
  if (typeof value !== 'string') return value;
  const fixed = value.replace(/محدوده/g, 'محدودة');
  if (fixed !== value) fixedTyposCount += 1;
  return fixed;
};

const cleanedArticles = articles.map((article) => {
  const nextArticle = { ...article };

  if (typeof nextArticle.title === 'string') nextArticle.title = fixText(nextArticle.title);
  if (typeof nextArticle.desc === 'string') nextArticle.desc = fixText(nextArticle.desc);

  const img = String(nextArticle.img || '').trim();
  const fallback = String(nextArticle.fallbackImg || '').trim();
  if (!fallback || (img && fallback === img)) {
    nextArticle.fallbackImg = DEFAULT_FALLBACK_IMG;
    fixedFallbackCount += 1;
  }

  if (Array.isArray(nextArticle.sections)) {
    const cleanedSections = [];
    for (const sec of nextArticle.sections) {
      if (!sec || typeof sec !== 'object' || !VALID_TYPES.has(sec.type)) {
        removedSectionsCount += 1;
        continue;
      }

      if (sec.type === 'ul') {
        if (!Array.isArray(sec.items)) {
          removedSectionsCount += 1;
          continue;
        }
        cleanedSections.push({
          ...sec,
          items: sec.items.map((item) => fixText(item))
        });
      } else {
        if (typeof sec.text !== 'string' || !sec.text.trim()) {
          removedSectionsCount += 1;
          continue;
        }
        cleanedSections.push({
          ...sec,
          text: fixText(sec.text)
        });
      }
    }
    nextArticle.sections = cleanedSections;
  }

  return nextArticle;
});

const output = isWrapped ? { ...raw, articles: cleanedArticles } : cleanedArticles;
fs.writeFileSync(dataPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

console.log(
  JSON.stringify(
    {
      totalArticles: cleanedArticles.length,
      removedSectionsCount,
      fixedFallbackCount,
      fixedTyposCount
    },
    null,
    2
  )
);
