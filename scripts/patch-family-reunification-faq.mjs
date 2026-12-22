import fs from 'node:fs';

const filePath = 'data/articles.json';
const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
const list = Array.isArray(data) ? data : data.articles;

const targetSlug = 'family-reunification-germany-france-2026-requirements-guide';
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
        text: 'تنبيه حول التحديث القانوني'
      },
      {
        type: 'p',
        text: 'تخضع متطلبات لمّ الشمل العائلي — بما في ذلك العتبات المالية، ومعايير السكن، وإجراءات التصديق — لتحديثات تشريعية وتعليمات محلية قد تختلف من ولاية أو محافظة لأخرى؛ لذا يُنصح بمراجعة الجهة القنصلية أو الإدارية المختصة قبل إيداع الملف.'
      },
      {
        type: 'h3',
        text: 'أسئلة شائعة'
      },
      {
        type: 'ul',
        items: [
          'هل يُشترط إثبات اللغة قبل السفر في كلا البلدين؟ يرتبط شرط اللغة المسبق بالمسار والصفة القانونية للمقيم، وقد توجد استثناءات لبعض الفئات وفق القوانين السارية.',
          'لماذا تختلف تقديرات الدخل ومساحة السكن؟ لأنها تتأثر بعدد أفراد الأسرة، والمنطقة الجغرافية، وضوابط الجهة المختصة بدراسة الطلب.',
          'ما الخطوة العملية قبل التقديم؟ التأكد من صلاحية الوثائق وترجمتها المعتمدة ومطابقة بيانات السكن والدخل لأحدث التعليمات الرسمية.'
        ]
      }
    ];

list[idx] = {
  ...current,
  sections: [...existingSections, ...additions]
};

fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
console.log('Patched FAQ & legal notice:', targetSlug);
