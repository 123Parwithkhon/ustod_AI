/** Файлы для скачивания: Moodle XML, Word и Excel. Повторяет backend/app/services/export.py. */
import { strToU8, zipSync } from "fflate";

import type { QuestionRow, TestRow } from "./store";

type Language = "ru" | "tg";

const TEXT = {
  ru: {
    easy: "Лёгкий", medium: "Средний", hard: "Сложный", single_choice: "Один ответ", multiple_choice: "Несколько ответов",
    open_answer: "Открытый вопрос", answer: "Правильный ответ", explanation: "Пояснение", answers: "Ответы для преподавателя",
    question: "Вопрос", type: "Тип", difficulty: "Сложность", option: "Вариант",
  },
  tg: {
    easy: "Осон", medium: "Миёна", hard: "Душвор", single_choice: "Як ҷавоб", multiple_choice: "Якчанд ҷавоб",
    open_answer: "Саволи кушода", answer: "Ҷавоби дуруст", explanation: "Шарҳ", answers: "Ҷавобҳо барои омӯзгор",
    question: "Савол", type: "Намуд", difficulty: "Душворӣ", option: "Вариант",
  },
};
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const OFFICE = "http://schemas.openxmlformats.org";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const escapeXml = (value: string) =>
  value
    // Эти символы запрещены в XML
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const letter = (index: number) => "ABCDEFGH"[index];
const answerOf = (question: QuestionRow) =>
  question.question_type === "open_answer" ? question.reference_answer : question.correct_indexes.map(letter).join(", ");

function pack(main: string, mainType: string, files: Record<string, string>, type: string): Blob {
  const parts = Object.fromEntries(
    Object.entries({
      "[Content_Types].xml": `${HEAD}<Types xmlns="${OFFICE}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${mainType}</Types>`,
      "_rels/.rels": `${HEAD}<Relationships xmlns="${OFFICE}/package/2006/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument/2006/relationships/officeDocument" Target="${main}"/></Relationships>`,
      ...files,
    }).map(([name, content]) => [name, strToU8(content)]),
  );
  return new Blob([new Uint8Array(zipSync(parts))], { type });
}

type Paragraph = { text: string; bold?: boolean; size?: number; newPage?: boolean };

export function makeDocx(paragraphs: Paragraph[]): Blob {
  const body = paragraphs
    .map(({ text, bold, size, newPage }) => {
      const style = `${bold ? "<w:b/>" : ""}${size ? `<w:sz w:val="${size * 2}"/>` : ""}`;
      return `<w:p>${newPage ? "<w:pPr><w:pageBreakBefore/></w:pPr>" : ""}<w:r>${style && `<w:rPr>${style}</w:rPr>`}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
    })
    .join("");
  return pack(
    "word/document.xml",
    `<Override PartName="/word/document.xml" ContentType="${DOCX}.main+xml"/>`,
    { "word/document.xml": `${HEAD}<w:document xmlns:w="${OFFICE}/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>` },
    DOCX,
  );
}

function toDocx(test: TestRow, language: Language): Blob {
  const label = TEXT[language];
  return makeDocx([
    { text: test.title, bold: true, size: 20 },
    ...(test.description ? [{ text: test.description }] : []),
    ...test.questions.flatMap((question, index) => [
      { text: `${index + 1}. ${question.question_text}`, bold: true },
      ...(question.options.length ? question.options.map((option, i) => ({ text: `${letter(i)}) ${option}` })) : [{ text: "_".repeat(60) }]),
    ]),
    { text: label.answers, bold: true, size: 16, newPage: true },
    ...test.questions.flatMap((question, index) => [
      { text: `${index + 1}. ${answerOf(question)} (${label[question.difficulty].toLowerCase()})`, bold: true },
      ...(question.explanation ? [{ text: `${label.explanation}: ${question.explanation}` }] : []),
    ]),
  ]);
}

function toXlsx(test: TestRow, language: Language): Blob {
  const label = TEXT[language];
  const optionCount = Math.max(0, ...test.questions.map((question) => question.options.length));
  const slots = Array.from({ length: optionCount }, (_, index) => index);
  const rows: (string | number)[][] = [
    ["№", label.question, label.type, label.difficulty, ...slots.map((i) => `${label.option} ${letter(i)}`), label.answer, label.explanation],
    ...test.questions.map((question, index) => [
      index + 1, question.question_text, label[question.question_type], label[question.difficulty],
      ...slots.map((i) => question.options[i] ?? ""), answerOf(question), question.explanation,
    ]),
  ];
  // inlineStr: текст с «=» в начале не станет формулой
  const cells = rows
    .map((row, r) => `<row r="${r + 1}">${row.map((value, c) => {
      const ref = `${String.fromCharCode(65 + c)}${r + 1}`;
      return typeof value === "number" ? `<c r="${ref}"><v>${value}</v></c>` : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
    }).join("")}</row>`)
    .join("");
  const widths = [5, 60, 20, 14, ...slots.map(() => 28), 30, 60];
  const columns = widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join("");
  const main = `${OFFICE}/spreadsheetml/2006/main`;
  const relations = `${OFFICE}/officeDocument/2006/relationships`;
  return pack(
    "xl/workbook.xml",
    `<Override PartName="/xl/workbook.xml" ContentType="${XLSX}.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    {
      "xl/workbook.xml": `${HEAD}<workbook xmlns="${main}" xmlns:r="${relations}"><sheets><sheet name="Test" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      "xl/_rels/workbook.xml.rels": `${HEAD}<Relationships xmlns="${OFFICE}/package/2006/relationships"><Relationship Id="rId1" Type="${relations}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
      "xl/worksheets/sheet1.xml": `${HEAD}<worksheet xmlns="${main}"><cols>${columns}</cols><sheetData>${cells}</sheetData></worksheet>`,
    },
    XLSX,
  );
}

function toMoodle(test: TestRow): Blob {
  const text = (value: string) => `<text>${escapeXml(value)}</text>`;
  // Moodle показывает поле как HTML, поэтому текст экранируется дважды
  const html = (tag: string, value: string, attributes = "", inner = "") =>
    `<${tag}${attributes} format="html">${text(escapeXml(value))}${inner}</${tag}>`;
  const questions = test.questions.map((question, index) => {
    const open = question.question_type === "open_answer";
    const count = question.correct_indexes.length;
    // В вопросе с несколькими ответами ошибка отнимает баллы, иначе выгодно отметить всё
    const penalty = count === 1 ? 0 : -100 / Math.max(1, question.options.length - count);
    const answers = question.options.map((option, i) => {
      const value = question.correct_indexes.includes(i) ? 100 / count : penalty;
      return html("answer", option, ` fraction="${Number(value.toFixed(5))}"`, html("feedback", ""));
    });
    return `<question type="${open ? "essay" : "multichoice"}"><name>${text(`${index + 1}. ${question.question_text.slice(0, 80)}`)}</name>${html("questiontext", question.question_text)}${html("generalfeedback", question.explanation)}<defaultgrade>1</defaultgrade><penalty>0</penalty><hidden>0</hidden>${
      open
        ? `<responseformat>editor</responseformat><responserequired>1</responserequired>${html("graderinfo", question.reference_answer)}`
        : `<single>${count === 1}</single><shuffleanswers>true</shuffleanswers><answernumbering>ABCD</answernumbering>${answers.join("")}`
    }</question>`;
  });
  const category = `<question type="category"><category>${text(`$course$/top/${test.title.replaceAll("/", "//")}`)}</category></question>`;
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<quiz>${category}${questions.join("\n")}</quiz>`], { type: "application/xml" });
}

export function exportTest(test: TestRow, format: string, language: Language): Blob | null {
  if (format === "docx") return toDocx(test, language);
  if (format === "xlsx") return toXlsx(test, language);
  return format === "xml" ? toMoodle(test) : null;
}
