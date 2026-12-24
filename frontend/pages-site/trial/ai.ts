/**
 * Замена AI в пробном режиме. Это обычная программа: она выбирает предложения из текста
 * и сравнивает слова. Смысл она не понимает, и интерфейс прямо об этом говорит.
 */
import type { PracticalCase, SubmissionDetail } from "@/lib/api/schemas";
import { TrialError } from "./error";
import type { ControlQuestion, QuestionRow } from "./store";

type Language = "ru" | "tg";

const STOP = new Set(
  ("этот эта это эти того этого этой этих который которая которое которые которых также только чтобы потому поэтому " +
    "когда если между через после перед более менее очень можно нужно должен быть было были будет является являются " +
    "однако например такой такие таким такая другой другие другого свой свои своих всех всего каждый каждая может могут " +
    "сначала затем потом здесь тогда почти около много мало больше меньше " +
    "барои аммо вале ҳамин ҳамчун инчунин бояд метавон мекунад мекунанд мебошад мебошанд дорад доранд карда шуда " +
    "онҳо дигар байни баъди пеш вақте агар чунки зеро бисёр").split(" "),
);
const CONCLUSION = /таким образом|следовательно|поэтому|значит|итак|в итоге|ҳамин тавр|хулоса|аз ин рӯ|бинобар ин/i;

const unique = <T,>(items: T[]) => [...new Set(items)];
const words = (text: string) => text.toLowerCase().match(/\p{L}[\p{L}-]*/gu) ?? [];
/** Начало слова вместо полного разбора: «ледник» и «ледников» считаются одним словом. */
const stem = (word: string) => word.slice(0, 5);
const contentWords = (text: string) => words(text).filter((word) => word.length > 4 && !STOP.has(word));
const stems = (text: string) => new Set(contentWords(text).map(stem));

/** Место слова в предложении. Слово целиком: «река» не найдётся внутри «рекам». */
function placeOf(sentence: string, word: string): number {
  return sentence.toLowerCase().search(new RegExp(`(?<![\\p{L}-])${word}(?![\\p{L}-])`, "u"));
}

/** Случайность с зерном: один и тот же текст даёт одинаковый результат. */
function randomizer(text: string) {
  let seed = 7;
  for (let i = 0; i < Math.min(text.length, 5000); i += 1) seed = (seed * 31 + text.charCodeAt(i)) >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function sentencesOf(text: string): string[] {
  // В PDF предложение разорвано на строки, их нужно склеить
  const lines = text.split("\n");
  let joined = "";
  lines.forEach((line, index) => {
    const next = lines[index + 1] ?? "";
    const continues = !/[.!?:;]$/.test(line) && (/^[\p{Ll}\d(«"–—-]/u.test(next) || line.length > 60);
    joined += line + (continues ? " " : "\n");
  });
  const found = joined
    .split("\n")
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[\p{Lu}«"\d])/u))
    .map((sentence) => sentence.trim())
    .filter((sentence) => /[.!?]$/.test(sentence) && sentence.length >= 30 && sentence.length <= 230 && contentWords(sentence).length >= 2);
  return unique(found);
}

function study(text: string) {
  const sentences = sentencesOf(text);
  const counts = new Map<string, number>();
  for (const word of contentWords(text)) counts.set(stem(word), (counts.get(stem(word)) ?? 0) + 1);
  const weight = (sentence: string) => {
    const own = [...stems(sentence)];
    return own.reduce((sum, item) => sum + (counts.get(item) ?? 0), 0) / Math.sqrt(own.length || 1);
  };
  const ranked = [...sentences].sort((a, b) => weight(b) - weight(a));
  const keywords = unique(contentWords(sentences.join(" ")))
    .filter((word, index, all) => all.findIndex((other) => stem(other) === stem(word)) === index)
    .sort((a, b) => (counts.get(stem(b)) ?? 0) - (counts.get(stem(a)) ?? 0));
  if (sentences.length < 4 || keywords.length < 6) throw new TrialError(422, "trial_text");
  const inOrder = (items: string[]) => sentences.filter((sentence) => items.includes(sentence));
  const conclusions = sentences.filter((sentence) => CONCLUSION.test(sentence)).slice(0, 3);
  return { sentences, ranked, keywords, inOrder, conclusions: conclusions.length ? conclusions : sentences.slice(-1) };
}

function definitionsOf(sentences: string[]): { term: string; meaning: string }[] {
  return sentences.flatMap((sentence) => {
    const match = /^([\p{L} -]{3,50}?)(?:: | [—–-] (?:это |ин )?| это | ин )(.{15,})$/u.exec(sentence);
    return match && words(match[1]).length <= 4 ? [{ term: match[1], meaning: match[2].replace(/\.$/, "") }] : [];
  }).slice(0, 8);
}

const HEADINGS = {
  ru: { idea: "Основная идея", brief: "Краткое содержание", terms: "Определения", theses: "Ключевые тезисы", conclusions: "Выводы" },
  tg: { idea: "Ғояи асосӣ", brief: "Мазмуни мухтасар", terms: "Таърифҳо", theses: "Нуктаҳои калидӣ", conclusions: "Хулосаҳо" },
};

export function makeSummary(title: string, text: string, language: Language): string {
  const { sentences, ranked, inOrder, conclusions } = study(text);
  const label = HEADINGS[language];
  const list = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
  const terms = definitionsOf(sentences);
  return [
    `# ${title}`,
    `## ${label.idea}\n${ranked[0]}`,
    `## ${label.brief}\n${inOrder(ranked.slice(0, 4)).join(" ")}`,
    terms.length ? `## ${label.terms}\n${list(terms.map(({ term, meaning }) => `${term}: ${meaning}`))}` : "",
    `## ${label.theses}\n${list(inOrder(ranked.slice(0, 6)))}`,
    `## ${label.conclusions}\n${list(conclusions)}`,
  ].filter(Boolean).join("\n\n");
}

const TEST_TEXT = {
  ru: {
    title: "Тест", gap: "Какое слово пропущено?", facts: "Какие предложения совпадают с лекцией? В остальных одно слово заменено.",
    open: "Объясните своими словами", source: "В лекции сказано",
  },
  tg: {
    title: "Тест", gap: "Кадом калима партофта шудааст?", facts: "Кадом ҷумлаҳо бо лексия мувофиқанд? Дар дигарҳо як калима иваз шудааст.",
    open: "Бо суханони худ шарҳ диҳед", source: "Дар лексия гуфта шудааст",
  },
};

export function makeTest(title: string, text: string, language: Language): { title: string; questions: QuestionRow[] } {
  const { ranked, sentences, keywords } = study(text);
  const label = TEST_TEXT[language];
  const random = randomizer(text);
  const base = { correct_indexes: [] as number[], reference_answer: "", explanation: "", options: [] as string[] };

  /** Слова, похожие по окончанию и длине: так неверный вариант труднее угадать по форме. */
  const similar = (word: string, taken: string) =>
    keywords
      .filter((other) => stem(other) !== stem(word) && !stems(taken).has(stem(other)))
      .sort((a, b) => {
        const distance = (item: string) => (item.slice(-2) === word.slice(-2) ? 0 : 4) + Math.abs(item.length - word.length);
        return distance(a) - distance(b);
      });

  // Пары «предложение и слово»: сначала по одному слову из каждого предложения, потом по второму
  const pairs = [0, 1, 2, 3].flatMap((round) =>
    ranked.flatMap((sentence) => {
      const own = unique(contentWords(sentence)).sort((a, b) => keywords.indexOf(a) - keywords.indexOf(b));
      const word = own.filter((item) => keywords.some((keyword) => stem(keyword) === stem(item)))[round];
      return word && similar(word, sentence).length >= 3 ? [{ sentence, word }] : [];
    }),
  );
  const gaps = pairs.slice(0, 8);
  if (gaps.length < 8) throw new TrialError(422, "trial_text");

  const gapQuestion = ({ sentence, word }: (typeof pairs)[number], difficulty: "easy" | "medium"): QuestionRow => {
    const options = shuffle([word, ...similar(word, sentence).slice(0, 3)], random);
    const position = placeOf(sentence, word);
    return {
      ...base, id: crypto.randomUUID(), difficulty, question_type: "single_choice",
      question_text: `${label.gap} «${sentence.slice(0, position)}_____${sentence.slice(position + word.length)}»`,
      options, correct_indexes: [options.indexOf(word)], explanation: `${label.source}: «${sentence}»`,
    };
  };

  const factQuestion = (number: number, difficulty: "medium" | "hard"): QuestionRow => {
    const pick = (offset: number) => ranked[(number * 2 + offset) % ranked.length];
    const right = [pick(0), pick(1)];
    // Неверное утверждение: предложение из лекции, где одно слово заменено другим
    const wrong = [pick(2), pick(3)].map((sentence, index) => {
      // Лучше слово, которому нашлась замена с тем же окончанием: предложение остаётся складным
      const own = pairs.filter((item) => item.sentence === sentence);
      const pair = own.find((item) => similar(item.word, sentence)[0].slice(-2) === item.word.slice(-2)) ?? own[0] ?? pairs[index];
      const other = similar(pair.word, pair.sentence)[0];
      const position = placeOf(pair.sentence, pair.word);
      const replacement = position === 0 ? other[0].toUpperCase() + other.slice(1) : other;
      return pair.sentence.slice(0, position) + replacement + pair.sentence.slice(position + pair.word.length);
    });
    const options = shuffle(unique([...right, ...wrong]), random);
    return {
      ...base, id: crypto.randomUUID(), difficulty, question_type: "multiple_choice", question_text: label.facts, options,
      correct_indexes: right.map((item) => options.indexOf(item)).sort((a, b) => a - b),
      explanation: `${label.source}: «${right.join("» «")}»`,
    };
  };

  const openQuestion = (number: number): QuestionRow => {
    const sentence = ranked[(number * 2 + 1) % ranked.length];
    const next = sentences[sentences.indexOf(sentence) + 1] ?? "";
    return {
      ...base, id: crypto.randomUUID(), difficulty: "hard", question_type: "open_answer",
      question_text: `${label.open}: «${sentence}»`, reference_answer: `${sentence} ${next}`.trim(),
    };
  };

  return {
    title: `${label.title}: ${title}`.slice(0, 255),
    questions: [
      ...gaps.slice(0, 5).map((pair) => gapQuestion(pair, "easy")),
      ...gaps.slice(5, 8).map((pair) => gapQuestion(pair, "medium")),
      factQuestion(0, "medium"), factQuestion(1, "medium"), factQuestion(2, "hard"), factQuestion(3, "hard"),
      openQuestion(0), openQuestion(1), openQuestion(2),
    ],
  };
}

export function makeCase(title: string, text: string, language: Language) {
  const { ranked, inOrder } = study(text);
  const [main, ...rest] = ranked;
  const support = inOrder(rest.slice(0, 3));
  const weights = [30, 30, 20, 20];
  const criteria = (names: string[]): PracticalCase["evaluation_criteria"] =>
    names.map((name, index) => ({ name, weight: weights[index], description: "" }));
  if (language === "tg") {
    return {
      title: `Кейс: ${title}`.slice(0, 255),
      description: `## Вазъият\nШумо мавзӯи «${title}»-ро ба ҳамкурсон мефаҳмонед. Дар лексия чунин фикр ҳаст: «${main}»\n\n## Мушкилот\nЯке аз ҳамкурсон ба ин розӣ нест ва далел мепурсад.\n\n## Супориши донишҷӯ\nИн фикрро бо суханони худ шарҳ диҳед, ду далел аз лексия оред ва як мисол аз ҳаёт гӯед.`,
      expected_solution: `Дар ҷавоб бояд ба ин фикрҳо такя карда шавад:\n${support.map((item) => `- ${item}`).join("\n")}`,
      evaluation_criteria: criteria(["Фаҳмиши мавзӯъ", "Далелҳо аз лексия", "Мантиқи шарҳ", "Мисоли амалӣ"]),
    };
  }
  return {
    title: `Кейс: ${title}`.slice(0, 255),
    description: `## Ситуация\nВы объясняете однокурсникам тему «${title}». В лекции есть мысль: «${main}»\n\n## Проблема\nОдин из однокурсников с ней не согласен и просит доказательств.\n\n## Задача студента\nОбъясните эту мысль своими словами, приведите два довода из лекции и один пример из жизни.`,
    expected_solution: `Ответ должен опираться на эти мысли лекции:\n${support.map((item) => `- ${item}`).join("\n")}`,
    evaluation_criteria: criteria(["Понимание темы", "Доводы из лекции", "Логика объяснения", "Практический пример"]),
  };
}

const isTajik = (text: string) => (text.match(/[ғӣқӯҳҷ]/gi)?.length ?? 0) > text.length / 200;

export function analyseWork(text: string): { analysis: NonNullable<SubmissionDetail["analysis"]>; questions: ControlQuestion[] } {
  const { sentences, ranked, keywords, inOrder, conclusions } = study(text);
  const tajik = isTajik(text);
  const pick = (index: number) => ranked[index % ranked.length];
  const near = (sentence: string) => {
    const index = sentences.indexOf(sentence);
    return sentences.slice(Math.max(0, index - 1), index + 2).join(" ");
  };
  const about = (word: string) => sentences.filter((sentence) => stems(sentence).has(stem(word))).slice(0, 3).join(" ");
  const last = conclusions[conclusions.length - 1];
  const items: [string, string, "easy" | "medium" | "hard"][] = tajik
    ? [
        [`Кори шумо дар бораи чист? Чаро ин фикр муҳим аст: «${pick(0)}»`, near(pick(0)), "easy"],
        [`Дар кори шумо «${keywords[0]}» чӣ маъно дорад? Бо суханони худ шарҳ диҳед.`, about(keywords[0]), "easy"],
        [`Шумо навиштаед: «${pick(1)}» Инро чӣ исбот мекунад?`, near(pick(1)), "medium"],
        [`Шумо ба ин фикр чӣ тавр расидед: «${pick(2)}» Ба кадом маълумот такя кардед?`, near(pick(2)), "hard"],
        [`Аз ин чӣ хулоса мебарояд: «${last}»`, near(last), "medium"],
      ]
    : [
        [`О чём ваша работа? Почему для неё важна мысль: «${pick(0)}»`, near(pick(0)), "easy"],
        [`Что в вашей работе означает «${keywords[0]}»? Объясните своими словами.`, about(keywords[0]), "easy"],
        [`Вы пишете: «${pick(1)}» Чем это подтверждается?`, near(pick(1)), "medium"],
        [`Как вы пришли к мысли: «${pick(2)}» На какие данные опирались?`, near(pick(2)), "hard"],
        [`Что следует из вашей мысли: «${last}»`, near(last), "medium"],
      ];
  return {
    analysis: {
      topic: text.split("\n")[0].slice(0, 200), problem: "", theses: inOrder(ranked.slice(0, 4)), arguments: inOrder(ranked.slice(4, 7)),
      methods: [], conclusions, concepts: definitionsOf(sentences),
    },
    questions: items.map(([question_text, expected_answer, difficulty], index) => ({
      id: crypto.randomUUID(), position: index + 1, question_text, expected_answer, difficulty,
      evaluation_criteria: tajik
        ? ["Ҷавоб ба саволи додашуда аст", "Фикрҳои кор истифода шудаанд", "Бо суханони худ гуфта шудааст"]
        : ["Ответ на заданный вопрос", "Использованы мысли из работы", "Сказано своими словами"],
      answer_text: null, score: null, feedback: null,
    })),
  };
}

const FEEDBACK = {
  ru: {
    empty: "Ответ слишком короткий.", copied: "Ответ почти повторяет исходный текст. Скажите то же своими словами.",
    low: "В ответе мало общего с темой вопроса.", medium: "Ответ связан с темой, но раскрывает её не полностью.",
    high: "Ответ развёрнутый и опирается на мысли из текста.",
  },
  tg: {
    empty: "Ҷавоб аз ҳад кӯтоҳ аст.", copied: "Ҷавоб матни аслиро қариб такрор мекунад. Инро бо суханони худ гӯед.",
    low: "Ҷавоб бо мавзӯи савол кам алоқа дорад.", medium: "Ҷавоб ба мавзӯъ дахл дорад, аммо онро пурра намекушояд.",
    high: "Ҷавоб муфассал аст ва ба фикрҳои матн такя мекунад.",
  },
};

/** Балл по совпадению слов, длине ответа и списыванию. */
export function gradeAnswer(answer: string, expected: string): { score: number; feedback: string } {
  const text = FEEDBACK[isTajik(expected) ? "tg" : "ru"];
  const given = words(answer);
  if (given.length < 3) return { score: given.length ? 5 : 0, feedback: text.empty };
  const target = stems(expected);
  const own = stems(answer);
  const shared = [...own].filter((item) => target.has(item)).length;
  const coverage = Math.min(1, shared / Math.max(1, Math.min(5, target.size)));
  const length = Math.min(1, given.length / 20);
  let score = Math.round(100 * (0.7 * coverage + 0.3 * length * Math.min(1, coverage * 2)));
  const source = ` ${words(expected).join(" ")} `;
  const copied = given.length >= 7 && given.some((_, i) => i + 7 <= given.length && source.includes(` ${given.slice(i, i + 7).join(" ")} `));
  if (copied) {
    score = Math.min(score, 45);
    return { score, feedback: text.copied };
  }
  return { score, feedback: score < 50 ? text.low : score < 75 ? text.medium : text.high };
}

export function assessWork(questions: ControlQuestion[]) {
  const tajik = isTajik(questions.map((item) => item.expected_answer).join(" "));
  const grades = questions.map((item) => gradeAnswer(item.answer_text ?? "", item.expected_answer));
  const total = Math.round((grades.reduce((sum, grade) => sum + grade.score, 0) / grades.length) * 100) / 100;
  const numbers = (test: (score: number) => boolean) =>
    questions.filter((_, index) => test(grades[index].score)).map((item) => item.position).join(", ");
  const strong = numbers((score) => score >= 75);
  const weak = numbers((score) => score < 50);
  return {
    grades,
    total,
    result: {
      ai_feedback: tajik
        ? "Ин баҳои санҷишӣ аст: барнома калимаҳои ҷавобро бо матни кор муқоиса кард. Маъноро он намефаҳмад, қарорро омӯзгор мебарорад."
        : "Это пробная оценка без AI: программа сравнила слова ответов с текстом работы. Смысл она не понимает, решение принимает преподаватель.",
      strengths: strong ? [tajik ? `Ҷавобҳои муфассал ба саволҳои: ${strong}` : `Развёрнутые ответы на вопросы: ${strong}`] : [],
      weaknesses: weak ? [tajik ? `Ҷавобҳои суст ба саволҳои: ${weak}` : `Слабые ответы на вопросы: ${weak}`] : [],
      recommendations: weak ? [tajik ? "Ин қисмҳои корро аз нав хонед ва бо суханони худ нақл кунед." : "Перечитайте эти части работы и перескажите их своими словами."] : [],
    },
  };
}
