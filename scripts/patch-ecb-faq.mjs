import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const ARTICLES_PATH = path.join(ROOT_DIR, "data", "articles.json");

const TARGET_SLUG = "ecb-tuominen-cash-reserve-cyberattacks-2026";

const FAQ_BLOCKS = [
  {
    type: "h3",
    text: "أسئلة شائعة للقارئ",
  },
  {
    type: "ul",
    items: [
      "هل تعني دعوة المركزي الأوروبي للاحتفاظ بالنقد أن أموال العملاء في خطر؟ لا، فقد استبعدت المسؤولة ضياع أموال العملاء، وركّز التحذير على احتمالات تأخر العمليات أو انقطاع الخدمات مؤقتاً.",
      "كم بلغت زيادة الحوادث السيبرانية المبلغ عنها في 2026؟ ارتفعت البلاغات من 45 حادثة في العام السابق إلى 90 حادثة وفق ما نقلته هاندلسبلات.",
      "ما الهدف العملي من الاحتفاظ بسيولة احتياطية؟ تغطية الاحتياجات الأساسية قصيرة الأجل مثل الغذاء والوقود والدواء إلى حين استعادة الأنظمة الرقمية.",
    ],
  },
];

async function main() {
  const raw = await fs.readFile(ARTICLES_PATH, "utf8");
  const articles = JSON.parse(raw);

  if (!Array.isArray(articles)) {
    throw new Error("data/articles.json يجب أن يكون مصفوفة.");
  }

  const article = articles.find((item) => item && item.slug === TARGET_SLUG);
  if (!article) {
    throw new Error(`لم يتم العثور على المقال: ${TARGET_SLUG}`);
  }

  if (!Array.isArray(article.sections)) {
    article.sections = [];
  }

  const alreadyHasFaq = article.sections.some(
    (sec) => sec && sec.type === "h3" && String(sec.text || "").includes("أسئلة شائعة")
  );

  if (alreadyHasFaq) {
    console.log("قسم الأسئلة الشائعة موجود مسبقاً؛ لم يتم إجراء تعديل.");
    return;
  }

  const disclaimerIndex = article.sections.findIndex(
    (sec) =>
      sec &&
      typeof sec.text === "string" &&
      sec.text.includes("تنبيه تحريري")
  );

  if (disclaimerIndex !== -1) {
    article.sections.splice(disclaimerIndex, 0, ...FAQ_BLOCKS);
  } else {
    article.sections.push(...FAQ_BLOCKS);
  }

  await fs.writeFile(ARTICLES_PATH, JSON.stringify(articles, null, 2) + "\n", "utf8");
  console.log(`تمت إضافة قسم الأسئلة الشائعة إلى ${TARGET_SLUG}`);
}

main().catch((err) => {
  console.error("خطأ:", err.message);
  process.exitCode = 1;
});
