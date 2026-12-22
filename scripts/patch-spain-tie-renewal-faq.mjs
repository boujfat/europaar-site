import fs from 'node:fs';

const filePath = 'data/articles.json';
const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
const list = Array.isArray(data) ? data : data.articles;

const targetSlug = 'renew-residence-card-spain-2026-documents-deadlines-guide';
const idx = list.findIndex((a) => a.slug === targetSlug);
if (idx === -1) throw new Error('Slug not found');

const current = list[idx];
const existingSections = Array.isArray(current.sections) ? current.sections : [];

const hasFaq = existingSections.some(
  (s) => s.type === 'h3' && typeof s.text === 'string' && s.text.includes('أسئلة شائعة')
);

const additions = hasFaq
  ? []
  : [
      {
        type: 'h3',
        text: 'تنبيه حول التحديث القانوني والإداري'
      },
      {
        type: 'p',
        text: 'قد تتغير النماذج الرسمية، وقيم الرسوم الإدارية، وتفاصيل الاستثناءات بحسب نوع التصريح أو المكتب المختص؛ لذا يُنصح بمراجعة التعليمات السارية لدى وزارة الإدماج والضمان الاجتماعي والهجرة والشرطة الوطنية قبل الدفع أو الإيداع.'
      },
      {
        type: 'h3',
        text: 'أسئلة شائعة'
      },
      {
        type: 'ul',
        items: [
          'هل يغني تجديد الإذن عن حجز موعد البصمات؟ لا، فبعد صدور الموافقة يلزم حجز موعد البصمات لاستخراج بطاقة TIE الجديدة ضمن المهلة المحددة.',
          'هل يمكن السفر خارج إسبانيا أثناء انتظار التجديد؟ يرتبط ذلك بوضعية البطاقة والمهلة القانونية، ويُعد السفر عند التأخر أو انتهاء الصلاحية محفوفاً بالمخاطر.',
          'ما الفرق بين العمل لحساب الغير والعمل الحر أو الإقامة غير الربحية؟ تتشابه الآجال العامة، لكن المستندات التكميلية وإثبات الموارد أو النشاط تختلف حسب نوع التصريح.'
        ]
      }
    ];

list[idx] = {
  ...current,
  sections: [...existingSections, ...additions]
};

fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
console.log('Patched FAQ & legal notice:', targetSlug);
