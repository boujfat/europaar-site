import fs from 'node:fs';
import path from 'node:path';

const FILE_PATH = path.resolve('data/articles.json');

const TARGETS = {
  'us-court-order-dv-2027-lottery-registration-dates-appeal-2026': {
    heading: 'تنبيه تنظيمي وقانوني',
    text: 'المعلومات الواردة حول مواعيد التسجيل أو الطعون القضائية في برنامج الهجرة العشوائية إعلامية عامة وقد تتغير بقرارات رسمية؛ يُرجى مراجعة المصادر الحكومية المعتمدة قبل اتخاذ أي إجراء.'
  },
  'italy-work-permits-2027-click-day-official-sites': {
    heading: 'تنبيه تنظيمي وقانوني',
    text: 'تعتمد مواعيد وشروط تصاريح العمل والـ Click Day على التعليمات الوزارية الصادرة عن الجهات الإيطالية المختصة؛ يُنصح بالتحقق من البوابات الرسمية قبل التقديم.'
  },
  'unesco-morocco-algeria-zellije-cultural-heritage-2026': {
    heading: 'تنبيه تحريري',
    text: 'يستند هذا التقرير إلى المعطيات الثقافية والإعلامية المتاحة حول ملفات التراث، مع احترام السياق التاريخي والفني لكل جهة مذكورة.'
  },
  'morocco-brazil-u17-world-cup-round-of-16-chile-4-1-saudi-2026': {
    heading: 'تنبيه تحريري',
    text: 'تُعرض النتائج والإحصاءات الرياضية لأغراض إعلامية وتحليلية بناءً على البيانات المنشورة وقت إعداد المادة.'
  }
};

const raw = fs.readFileSync(FILE_PATH, 'utf8');
const data = JSON.parse(raw);
const articles = Array.isArray(data) ? data : data.articles;

if (!Array.isArray(articles)) {
  throw new Error('تعذر العثور على مصفوفة المقالات داخل data/articles.json');
}

let updatedCount = 0;

for (const article of articles) {
  const config = TARGETS[article?.slug];
  if (!config) continue;

  const alreadyExists = JSON.stringify(article.sections ?? '').includes(config.heading);
  if (alreadyExists) continue;

  if (Array.isArray(article.sections)) {
    const sample = article.sections[0];
    if (typeof sample === 'string') {
      article.sections.push(`<h3>${config.heading}</h3><p>${config.text}</p>`);
    } else {
      article.sections.push({
        heading: config.heading,
        title: config.heading,
        body: config.text,
        text: config.text
      });
    }
    updatedCount += 1;
    continue;
  }

  const field = ['html', 'body', 'content'].find((k) => typeof article[k] === 'string');
  if (!field) continue;

  const block = `\n<h3>${config.heading}</h3>\n<p>${config.text}</p>`;
  if (article[field].includes(`<h3>${config.heading}</h3>`)) continue;

  article[field] = `${article[field].trim()}${block}\n`;
  updatedCount += 1;
}

fs.writeFileSync(FILE_PATH, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ updatedCount }, null, 2));
