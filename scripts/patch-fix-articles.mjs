import fs from 'node:fs';

const filePath = 'data/articles.json';
const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
const list = Array.isArray(raw) ? raw : raw.articles;

const disclaimersBySlug = {
  'eu-india-free-trade-agreement-2026': {
    heading: 'تنبيه تحريري',
    text: 'تستند هذه المادة إلى المعطيات المعلنة وقت التوقيع، وتبقى التفاصيل القطاعية والجداول الزمنية خاضعة للمصادقة والتنفيذ الرسمي.'
  },
  'morocco-kfw-500m-loans-water-climate-women-enterprises-2026': {
    heading: 'تنبيه تحريري',
    text: 'تُعرض الأرقام والمحاور وفق البلاغات المعلنة عند التوقيع، ولا تُغني عن متابعة وثائق الصرف والتنفيذ الرسمية.'
  },
  'morocco-ambassador-zainab-benthila-israel-2026': {
    heading: 'تنبيه تحريري',
    text: 'تعكس هذه المادة السياق الدبلوماسي المعلن وقت إقرار التعيين في المجلس الوزاري.'
  },
  'chad-visa-free-africa-algeria-2027': {
    heading: 'تنبيه تنظيمي',
    text: 'قد تتغير الضوابط الحدودية أو المتطلبات الصحية والوثائقية؛ يُنصح بمراجعة الجهات الرسمية قبل السفر.'
  },
  'morocco-court-ruling-proof-standards-article-493-2026': {
    heading: 'تنبيه قانوني',
    text: 'تقدم هذه المادة قراءة إعلامية لحيثيات منشورة ولا تُعد استشارة قانونية أو حكماً على وقائع أخرى.'
  },
  'caf-afcon-2028-2031-2033-bidding-deadline-morocco-algeria-2026': {
    heading: 'تنبيه تحريري',
    text: 'تبقى القرارات النهائية للاستضافة واللجان المقيّمة خاضعة لإعلانات الاتحاد الإفريقي لكرة القدم الرسمية.'
  },
  'exchange-driving-license-france-spain-2026-guide': {
    heading: 'تنبيه تنظيمي',
    text: 'تختلف الرسوم والمواعيد والوثائق المطلوبة باختلاف الإدارة والاتفاقيات السارية؛ يُنصح بالتحقق عبر ANTS أو DGT.'
  },
  'france-cheque-energie-2026-demande-31-decembre': {
    heading: 'تنبيه تنظيمي',
    text: 'تخضع الأهلية وآجال الإيداع للضوابط المعلنة على البوابة الرسمية chequeenergie.gouv.fr.'
  },
  'trump-macron-le-pen-france-2027-election-immigration-debate': {
    heading: 'تنبيه تحريري',
    text: 'ترصد هذه المادة سجالاً سياسياً وانتخابياً، ولا تعني تعديلاً تلقائياً في قوانين الهجرة أو الإقامة.'
  },
  'real-betis-beats-atletico-madrid-6-5-ezzalzouli-winner-2026': {
    heading: 'تنبيه تحريري',
    text: 'تستند هذه التغطية إلى معطيات المباراة المنشورة في سياقها الرياضي العام.'
  },
  'france-december-31-regularization-undocumented-workers-shortage-jobs-2026': {
    heading: 'تنبيه قانوني',
    text: 'المعطيات الواردة إعلامية ولا تُعد استشارة قانونية فردية؛ يُنصح بمراجعة محامٍ أو جهة رسمية مختصة.'
  },
  'san-sebastian-withdraws-world-cup-2030-costs-fifa-conditions': {
    heading: 'تنبيه تحريري',
    text: 'تستند هذه المادة إلى المعطيات المعلنة حول الانسحاب، وتبقى الترتيبات النهائية خاضعة للجهات المنظمة.'
  },
  'spain-mp-defends-immigrants-rejects-remigration-parliament-2026': {
    heading: 'تنبيه تحريري',
    text: 'تعكس هذه المادة مواقف برلمانية وسياسية متداولة، ولا تعني تغييراً فورياً في القوانين السارية.'
  },
  'spain-pp-vox-government-formation-talks-program-priorities-2026': {
    heading: 'تنبيه تحريري',
    text: 'ترصد هذه المادة معطيات المشاورات السياسية، ولا تمثل قرارات حكومية نهائية.'
  }
};

let disclaimersAdded = 0;
let imagesNormalized = 0;

for (const article of list) {
  if (!Array.isArray(article.sections)) continue;

  const disclaimer = disclaimersBySlug[article.slug];
  if (disclaimer) {
    const hasDisclaimer = article.sections.some(
      (s) => s.type === 'h3' && /(تنبيه|إخلاء)/.test(s.text || '')
    );
    if (!hasDisclaimer) {
      article.sections.push(
        { type: 'h3', text: disclaimer.heading },
        { type: 'p', text: disclaimer.text }
      );
      disclaimersAdded++;
    }
  }

  if (typeof article.img === 'string' && article.img.includes('unsplash.com')) {
    article.img = 'images/logo.jpg';
    imagesNormalized++;
  }
  if (typeof article.fallbackImg === 'string' && article.fallbackImg.includes('unsplash.com')) {
    article.fallbackImg = 'images/logo.jpg';
    imagesNormalized++;
  }
}

fs.writeFileSync(filePath, JSON.stringify(raw, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ disclaimersAdded, imagesNormalized }, null, 2));
