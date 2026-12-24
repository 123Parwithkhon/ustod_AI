/**
 * Замена сервера в пробном режиме. Маршруты, права и ошибки такие же, как в backend/app/api/routes.
 * Защиты это не даёт: всё работает в браузере, и владелец браузера может прочитать любые данные.
 */
import type { User } from "@/lib/api/schemas";
import { analyseWork, assessWork, gradeAnswer, makeCase, makeSummary, makeTest } from "./ai";
import { TrialError } from "./error";
import { exportTest } from "./export";
import { extractText } from "./extract";
import { DEMO_EMAILS, seedDb } from "./seed";
import {
  deleteFile, eraseAll, loadDb, loadFile, saveDb, saveFile,
  type AssignmentRow, type AttemptRow, type CaseRow, type CourseRow, type Db, type DocumentRow, type SubmissionRow, type TestRow, type UserRow,
} from "./store";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Role = User["role"];
type Context = {
  db: Db;
  user: UserRow;
  id: string;
  sub: string;
  query: URLSearchParams;
  /** Поля запроса уже проверены формами сайта (Zod) */
  text: (name: string) => string;
  body: Record<string, unknown>;
};
type Handler = (context: Context) => unknown;

const SESSION = "ustodai_trial_session";
const DELAY = 1500;
const PAGE_SIZE = 30;

const fail = (status: number, code: string): never => {
  throw new TrialError(status, code);
};
const missing = () => fail(404, "not_found");
const newRow = () => ({ id: crypto.randomUUID(), created_at: new Date().toISOString() });
const newest = <T,>(rows: T[]) => [...rows].reverse();
const average = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
const round = (value: number) => Math.round(value * 100) / 100;
const levelFor = (score: number) => (score < 50 ? "low" : score < 75 ? "medium" : "high");

// --- Пароли и вход ---
const toHex = (bytes: Uint8Array) => [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

async function hashPassword(password: string, salt = toHex(crypto.getRandomValues(new Uint8Array(16)))): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 200_000 }, key, 256,
  );
  return `${salt}:${toHex(new Uint8Array(bits))}`;
}

const passwordMatches = async (password: string, hash: string) => (await hashPassword(password, hash.split(":")[0])) === hash;
// После смены пароля старый вход перестаёт действовать
const sessionOf = (user: UserRow) => `${user.id}:${user.password_hash.slice(-16)}`;
const signIn = (user: UserRow) => localStorage.setItem(SESSION, sessionOf(user));

function currentUser(db: Db): UserRow {
  const session = localStorage.getItem(SESSION);
  return db.users.find((user) => user.is_active && sessionOf(user) === session) ?? fail(401, "not_authenticated");
}

const userOut = ({ id, email, full_name, role, preferred_language }: UserRow) => ({ id, email, full_name, role, preferred_language });
const adminUserOut = (user: UserRow) => ({ ...userOut(user), is_active: user.is_active, created_at: user.created_at });

// --- Права доступа ---
const courseOf = (db: Db, id: string) => db.courses.find((course) => course.id === id) ?? missing();
const nameOf = (db: Db, id: string) => db.users.find((user) => user.id === id)?.full_name ?? "";
const enrolled = (db: Db, courseId: string, user: UserRow) =>
  db.enrollments.some((item) => item.course_id === courseId && item.student_id === user.id);

/** Преподаватель видит своё, студент видит открытое на своих курсах, администратор материалов не видит. */
function visible(db: Db, user: UserRow, courseId: string, open: boolean): boolean {
  if (user.role === "teacher") return courseOf(db, courseId).teacher_id === user.id;
  return user.role === "student" && open && enrolled(db, courseId, user);
}
const seesDocument = (db: Db, user: UserRow) => (item: DocumentRow) => visible(db, user, item.course_id, item.is_published);
const seesTest = (db: Db, user: UserRow) => (item: TestRow) => visible(db, user, item.course_id, item.status === "published");
const seesAssignment = (db: Db, user: UserRow) => (item: AssignmentRow) => visible(db, user, item.course_id, item.status !== "draft");
const assignmentOf = (db: Db, id: string) => db.assignments.find((item) => item.id === id) ?? missing();
const documentOf = (db: Db, id: string) => db.documents.find((item) => item.id === id) ?? missing();
const seesSubmission = (db: Db, user: UserRow) => (item: SubmissionRow) =>
  user.role === "teacher" ? visible(db, user, assignmentOf(db, item.assignment_id).course_id, true) : item.student_id === user.id;

const find = <T extends { id: string }>(rows: T[], id: string, sees: (row: T) => boolean): T =>
  rows.find((row) => row.id === id && sees(row)) ?? missing();
const ownCourse = ({ db, user }: Context, id: string) => find(db.courses, id, (course) => course.teacher_id === user.id);
const ownCase = ({ db, user, id }: Context) => find(db.cases, id, (item) => seesDocument(db, user)(documentOf(db, item.document_id)));
const ownSummary = ({ db, user, id }: Context) => find(db.summaries, id, (item) => seesDocument(db, user)(documentOf(db, item.document_id)));

// --- Ответы ---
const courseOut = (db: Db, course: CourseRow) => ({
  id: course.id, title: course.title, description: course.description, language: course.language, created_at: course.created_at,
  teacher_name: nameOf(db, course.teacher_id), student_count: db.enrollments.filter((item) => item.course_id === course.id).length,
});

const documentOut = (db: Db, item: DocumentRow) => ({
  id: item.id, course_id: item.course_id, course_title: courseOf(db, item.course_id).title, title: item.title, file_type: item.file_type,
  original_language: item.original_language, is_published: item.is_published, created_at: item.created_at,
});

const caseOut = (db: Db, item: CaseRow, user: UserRow) => ({
  ...item, document_title: documentOf(db, item.document_id).title, expected_solution: user.role === "teacher" ? item.expected_solution : null,
});

function testOut(db: Db, test: TestRow, user: UserRow) {
  const attempts = db.attempts.filter((item) => item.test_id === test.id);
  const mine = attempts.find((item) => item.student_id === user.id);
  const teacher = user.role === "teacher";
  return {
    id: test.id, title: test.title, description: test.description, status: test.status, course_id: test.course_id,
    course_title: courseOf(db, test.course_id).title, document_id: teacher ? test.document_id : null, question_count: test.questions.length,
    attempt_count: teacher ? attempts.length : 0, created_at: test.created_at, my_score: mine?.score ?? null,
    my_status: mine ? (mine.results ? "completed" : "processing") : null,
  };
}

function submissionOut(db: Db, item: SubmissionRow) {
  const assignment = assignmentOf(db, item.assignment_id);
  return {
    id: item.id, assignment_id: assignment.id, assignment_title: assignment.title, course_id: assignment.course_id,
    course_title: courseOf(db, assignment.course_id).title, student_name: nameOf(db, item.student_id), file_type: item.file_type,
    state: item.status, error: item.error, total_score: item.result?.total_score ?? null,
    understanding_level: item.result?.understanding_level ?? null, review_status: item.result?.review_status ?? null, created_at: item.created_at,
  };
}

function userDetail(db: Db, user: UserRow) {
  const course_count = user.role === "teacher"
    ? db.courses.filter((course) => course.teacher_id === user.id).length
    : db.enrollments.filter((item) => item.student_id === user.id).length;
  const work_count = db.submissions.filter((item) => item.student_id === user.id).length;
  const attempt_count = db.attempts.filter((item) => item.student_id === user.id).length;
  return { ...adminUserOut(user), course_count, work_count, attempt_count, has_data: course_count + work_count + attempt_count > 0 };
}

// --- Отложенная работа вместо фоновых задач сервера ---
function finishDueWork(db: Db): boolean {
  const now = Date.now();
  let changed = false;
  const attempt = (work: () => void, onError: (code: string) => void) => {
    changed = true;
    try {
      work();
    } catch (error) {
      if (!(error instanceof TrialError)) console.error(error);
      onError(error instanceof TrialError ? error.code : "internal_error");
    }
  };
  for (const job of db.jobs) {
    if (job.processing_status !== "processing" || job.ready_at > now) continue;
    attempt(
      () => {
        const { id, course_id, title, text } = documentOf(db, job.document_id);
        if (job.kind === "summary") db.summaries.push({ ...newRow(), document_id: id, language: job.language, content: makeSummary(title, text, job.language) });
        if (job.kind === "case") db.cases.push({ ...newRow(), document_id: id, ...makeCase(title, text, job.language) });
        if (job.kind === "test") {
          db.tests.push({ ...newRow(), ...makeTest(title, text, job.language), course_id, document_id: id, description: "", status: "draft" });
        }
        job.processing_status = "completed";
      },
      (code) => Object.assign(job, { processing_status: "failed", processing_error: code }),
    );
  }
  for (const item of db.submissions) {
    if (item.ready_at > now) continue;
    if (item.status === "analysing") {
      attempt(
        () => Object.assign(item, analyseWork(item.text), { status: "awaiting_answers" }),
        (error) => Object.assign(item, { status: "analysis_failed", error }),
      );
    } else if (item.status === "grading") {
      attempt(
        () => {
          const { grades, total, result } = assessWork(item.questions);
          item.questions.forEach((question, index) => Object.assign(question, grades[index]));
          item.result = { ...result, teacher_comment: null, total_score: total, understanding_level: levelFor(total), review_status: "pending" };
          item.status = "done";
        },
        // Оценка слов не может не получиться, но зависнуть в «оценивается» работа не должна
        (error) => Object.assign(item, { status: "awaiting_answers", error }),
      );
    }
  }
  for (const item of db.attempts) {
    if (item.results || item.ready_at > now) continue;
    changed = true;
    const questions = db.tests.find((test) => test.id === item.test_id)?.questions ?? [];
    const results: NonNullable<AttemptRow["results"]> = Object.fromEntries(
      questions.map((question) => {
        const given = item.answers[question.id];
        if (typeof given === "string") return [question.id, gradeAnswer(given, question.reference_answer)];
        return [question.id, { score: String(given) === String(question.correct_indexes) ? 100 : 0, feedback: null }];
      }),
    );
    item.results = results;
    item.score = round(average(Object.values(results).map((result) => result.score)) ?? 0);
  }
  return changed;
}

// --- Изменения с общими проверками ---
function editableTest({ db, user, id }: Context): TestRow {
  const test = find(db.tests, id, seesTest(db, user));
  // Вопросы нельзя менять, когда тест уже кто-то прошёл: баллы станут несравнимы
  if (db.attempts.some((item) => item.test_id === id)) fail(409, "test_has_attempts");
  return test;
}

function assignmentValues(context: Context): Omit<AssignmentRow, "id" | "created_at"> {
  const { text, body } = context;
  return {
    course_id: ownCourse(context, text("course_id")).id, title: text("title"), description: text("description"),
    assignment_type: body.assignment_type as AssignmentRow["assignment_type"], deadline: (body.deadline as string | null) ?? null,
    status: body.status as AssignmentRow["status"],
  };
}

function emailTaken(db: Db, email: string): void {
  if (db.users.some((user) => user.email === email)) fail(409, "email_taken");
}

async function newUser({ db, text, body }: Pick<Context, "db" | "text" | "body">): Promise<UserRow> {
  const email = text("email").toLowerCase();
  emailTaken(db, email);
  const user: UserRow = {
    ...newRow(), email, full_name: text("full_name"), role: body.role as Role, is_active: true,
    preferred_language: body.preferred_language === "tg" ? "tg" : "ru", password_hash: await hashPassword(String(body.password)),
  };
  db.users.push(user);
  return user;
}

/** Свой аккаунт закрыть нельзя: хотя бы один администратор всегда остаётся. */
function otherUser({ db, user, id }: Context): UserRow {
  if (id === user.id) fail(409, "own_account");
  return find(db.users, id, () => true);
}

async function dropDocuments(db: Db, documents: DocumentRow[]): Promise<void> {
  const ids = new Set(documents.map((item) => item.id));
  db.documents = db.documents.filter((item) => !ids.has(item.id));
  db.summaries = db.summaries.filter((item) => !ids.has(item.document_id));
  db.cases = db.cases.filter((item) => !ids.has(item.document_id));
  db.jobs = db.jobs.filter((item) => !ids.has(item.document_id));
  for (const test of db.tests) if (test.document_id && ids.has(test.document_id)) test.document_id = null;
  for (const id of ids) await deleteFile(id);
}

const readFile = async (body: Record<string, unknown>) => {
  const file = body.file;
  if (!(file instanceof File)) throw new TrialError(422, "file_required");
  return { file, ...(await extractText(file)) };
};

// --- Маршруты: метод и путь, роль, действие ---
const routes: [Method, string, Role | null, Handler][] = [
  ["GET", "/auth/me", null, ({ user }) => userOut(user)],
  ["PATCH", "/auth/me", null, ({ user, text, body }) => {
    Object.assign(user, { full_name: text("full_name"), preferred_language: body.preferred_language });
    return userOut(user);
  }],
  ["POST", "/auth/password", null, async ({ user, body }) => {
    if (!(await passwordMatches(String(body.current_password), user.password_hash))) fail(400, "wrong_password");
    user.password_hash = await hashPassword(String(body.new_password));
    signIn(user);
  }],

  ["GET", "/courses", null, ({ db, user }) =>
    newest(db.courses).filter((course) => visible(db, user, course.id, true)).map((course) => courseOut(db, course))],
  ["POST", "/courses", "teacher", ({ db, user, text, body }) => {
    const course = { ...newRow(), teacher_id: user.id, title: text("title"), description: text("description"), language: body.language as CourseRow["language"] };
    db.courses.push(course);
    return courseOut(db, course);
  }],
  ["GET", "/courses/:id", null, ({ db, user, id }) => courseOut(db, find(db.courses, id, () => visible(db, user, id, true)))],
  ["PUT", "/courses/:id", "teacher", (context) => {
    const { text, body, id } = context;
    Object.assign(ownCourse(context, id), { title: text("title"), description: text("description"), language: body.language });
  }],
  ["DELETE", "/courses/:id", "teacher", async (context) => {
    const { db, id } = context;
    ownCourse(context, id);
    if (db.submissions.some((item) => assignmentOf(db, item.assignment_id).course_id === id)) fail(409, "has_submissions");
    await dropDocuments(db, db.documents.filter((item) => item.course_id === id));
    const tests = new Set(db.tests.filter((item) => item.course_id === id).map((item) => item.id));
    db.attempts = db.attempts.filter((item) => !tests.has(item.test_id));
    db.tests = db.tests.filter((item) => item.course_id !== id);
    db.assignments = db.assignments.filter((item) => item.course_id !== id);
    db.enrollments = db.enrollments.filter((item) => item.course_id !== id);
    db.courses = db.courses.filter((item) => item.id !== id);
  }],
  ["GET", "/courses/:id/students", "teacher", (context) => {
    const { db, id } = context;
    ownCourse(context, id);
    return db.enrollments
      .filter((item) => item.course_id === id)
      .flatMap((item) => {
        const student = db.users.find((user) => user.id === item.student_id);
        return student ? [{ id: student.id, full_name: student.full_name, email: student.email, joined_at: item.joined_at }] : [];
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }],
  ["POST", "/courses/:id/students", "teacher", (context) => {
    const { db, id, text } = context;
    ownCourse(context, id);
    const email = text("email").toLowerCase();
    const student = db.users.find((user) => user.email === email && user.role === "student") ?? fail(404, "student_not_found");
    if (enrolled(db, id, student)) fail(409, "already_enrolled");
    db.enrollments.push({ course_id: id, student_id: student.id, joined_at: new Date().toISOString() });
  }],
  ["DELETE", "/courses/:id/students/:sub", "teacher", (context) => {
    const { db, id, sub } = context;
    ownCourse(context, id);
    db.enrollments = db.enrollments.filter((item) => item.course_id !== id || item.student_id !== sub);
  }],

  ["GET", "/documents", null, ({ db, user }) => newest(db.documents).filter(seesDocument(db, user)).map((item) => documentOut(db, item))],
  ["POST", "/documents", "teacher", async (context) => {
    const { db, text, body } = context;
    const course = ownCourse(context, text("course_id"));
    const { file, type, text: content } = await readFile(body);
    const item: DocumentRow = {
      ...newRow(), course_id: course.id, title: text("title"), file_type: type, text: content, is_published: false,
      original_language: body.original_language as DocumentRow["original_language"],
    };
    await saveFile(item.id, file);
    db.documents.push(item);
    return documentOut(db, item);
  }],
  ["GET", "/documents/:id", null, ({ db, user, id }) => {
    const item = find(db.documents, id, seesDocument(db, user));
    const teacher = user.role === "teacher";
    const own = <T extends { document_id: string | null }>(rows: T[]) => newest(rows).filter((row) => row.document_id === id);
    return {
      document: documentOut(db, item),
      text_preview: teacher ? item.text.slice(0, 3000) : null,
      summaries: own(db.summaries),
      cases: own(db.cases).map((row) => caseOut(db, row, user)),
      tests: own(db.tests).filter(seesTest(db, user)).map((test) => testOut(db, test, user)),
      jobs: teacher ? own(db.jobs).slice(0, 5) : [],
      ai_configured: true,
    };
  }],
  ["PUT", "/documents/:id", "teacher", ({ db, user, id, text, body }) => {
    Object.assign(find(db.documents, id, seesDocument(db, user)), { title: text("title"), is_published: body.is_published === true });
  }],
  ["DELETE", "/documents/:id", "teacher", ({ db, user, id }) => dropDocuments(db, [find(db.documents, id, seesDocument(db, user))])],
  ["POST", "/documents/:id/generate", "teacher", ({ db, user, id, body }) => {
    find(db.documents, id, seesDocument(db, user));
    const kind = body.kind as "summary" | "test" | "case";
    if (db.jobs.some((job) => job.document_id === id && job.kind === kind && job.processing_status === "processing")) fail(409, "already_running");
    db.jobs.push({
      ...newRow(), document_id: id, kind, language: body.language === "tg" ? "tg" : "ru",
      processing_status: "processing", processing_error: null, ready_at: Date.now() + DELAY,
    });
  }],
  ["PUT", "/summaries/:id", "teacher", (context) => { ownSummary(context).content = context.text("content"); }],
  ["DELETE", "/summaries/:id", "teacher", (context) => {
    const { id } = ownSummary(context);
    context.db.summaries = context.db.summaries.filter((item) => item.id !== id);
  }],
  ["GET", "/cases", null, ({ db, user }) =>
    newest(db.cases).filter((item) => seesDocument(db, user)(documentOf(db, item.document_id))).map((item) => caseOut(db, item, user))],
  ["PUT", "/cases/:id", "teacher", (context) => {
    const { text, body } = context;
    const criteria = body.evaluation_criteria as CaseRow["evaluation_criteria"];
    if (criteria.reduce((sum, item) => sum + item.weight, 0) !== 100) fail(422, "weights");
    if (![text("title"), text("description"), text("expected_solution"), ...criteria.map((item) => item.name.trim())].every(Boolean)) fail(422, "validation_error");
    Object.assign(ownCase(context), {
      title: text("title"), description: text("description"), expected_solution: text("expected_solution"), evaluation_criteria: criteria,
    });
  }],
  ["DELETE", "/cases/:id", "teacher", (context) => {
    const { id } = ownCase(context);
    context.db.cases = context.db.cases.filter((item) => item.id !== id);
  }],

  ["GET", "/tests", null, ({ db, user }) => newest(db.tests).filter(seesTest(db, user)).map((test) => testOut(db, test, user))],
  ["GET", "/tests/:id", null, ({ db, user, id }) => {
    const test = find(db.tests, id, seesTest(db, user));
    const teacher = user.role === "teacher";
    return {
      test: testOut(db, test, user),
      questions: test.questions.map((question, index) => {
        const open = question.question_type === "open_answer";
        return {
          ...question, position: index + 1,
          correct_indexes: teacher && !open ? question.correct_indexes : null,
          reference_answer: teacher && open ? question.reference_answer : null,
          explanation: teacher ? question.explanation : null,
        };
      }),
      attempts: newest(db.attempts)
        .filter((item) => item.test_id === id && (teacher || item.student_id === user.id))
        .map((item) => ({
          ...item, student_name: nameOf(db, item.student_id), processing_status: item.results ? "completed" : "processing", processing_error: null,
        })),
    };
  }],
  ["PUT", "/tests/:id", "teacher", ({ db, user, id, text, body }) => {
    const test = find(db.tests, id, seesTest(db, user));
    if (body.status === "published" && !test.questions.length) fail(409, "test_empty");
    Object.assign(test, { title: text("title"), description: text("description"), status: body.status });
  }],
  ["DELETE", "/tests/:id", "teacher", (context) => {
    const { id } = editableTest(context);
    context.db.tests = context.db.tests.filter((item) => item.id !== id);
  }],
  ["PUT", "/tests/:id/questions/:sub", "teacher", (context) => {
    const { sub, text, body } = context;
    const question = find(editableTest(context).questions, sub, () => true);
    const options = (body.options as string[]).map((option) => option.trim());
    const correct = [...new Set(body.correct_indexes as number[])].sort((a, b) => a - b);
    const type = question.question_type;
    const valid = type === "open_answer"
      ? Boolean(text("reference_answer"))
      : options.length >= 2 && options.every(Boolean) && new Set(options).size === options.length &&
        (type === "single_choice" ? correct.length === 1 : correct.length >= 2 && correct.length < options.length);
    if (!valid || !text("question_text")) fail(422, "bad_question");
    Object.assign(question, { question_text: text("question_text"), explanation: text("explanation") });
    Object.assign(question, type === "open_answer" ? { reference_answer: text("reference_answer") } : { options, correct_indexes: correct });
  }],
  ["DELETE", "/tests/:id/questions/:sub", "teacher", (context) => {
    const test = editableTest(context);
    const question = find(test.questions, context.sub, () => true);
    if (test.status === "published" && test.questions.length === 1) fail(409, "test_empty");
    test.questions = test.questions.filter((item) => item !== question);
  }],
  ["POST", "/tests/:id/attempt", "student", ({ db, user, id, body }) => {
    const test = find(db.tests, id, seesTest(db, user));
    if (db.attempts.some((item) => item.test_id === id && item.student_id === user.id)) fail(409, "already_submitted");
    const given = body.answers as Record<string, number[] | string | undefined>;
    const answers = Object.fromEntries(
      test.questions.map(({ id: key, question_type }) => {
        const value = given[key];
        if (question_type === "open_answer") return [key, typeof value === "string" ? value.trim() : ""];
        return [key, Array.isArray(value) ? [...new Set(value)].sort((a, b) => a - b) : []];
      }),
    );
    db.attempts.push({ ...newRow(), test_id: id, student_id: user.id, answers, results: null, score: null, ready_at: Date.now() + DELAY });
  }],

  ["GET", "/assignments", null, ({ db, user }) =>
    newest(db.assignments).filter(seesAssignment(db, user)).map((item) => ({
      ...item, course_title: courseOf(db, item.course_id).title,
      submission_count: user.role === "teacher" ? db.submissions.filter((work) => work.assignment_id === item.id).length : 0,
      my_submission_id: db.submissions.find((work) => work.assignment_id === item.id && work.student_id === user.id)?.id ?? null,
    }))],
  ["POST", "/assignments", "teacher", (context) => { context.db.assignments.push({ ...newRow(), ...assignmentValues(context) }); }],
  ["PUT", "/assignments/:id", "teacher", (context) => {
    const { db, user, id } = context;
    const item = find(db.assignments, id, seesAssignment(db, user));
    const values = assignmentValues(context);
    if (values.course_id !== item.course_id && db.submissions.some((work) => work.assignment_id === id)) fail(409, "has_submissions");
    Object.assign(item, values);
  }],
  ["DELETE", "/assignments/:id", "teacher", ({ db, user, id }) => {
    find(db.assignments, id, seesAssignment(db, user));
    if (db.submissions.some((work) => work.assignment_id === id)) fail(409, "has_submissions");
    db.assignments = db.assignments.filter((item) => item.id !== id);
  }],

  ["GET", "/submissions", null, ({ db, user }) => newest(db.submissions).filter(seesSubmission(db, user)).map((item) => submissionOut(db, item))],
  ["POST", "/submissions", "student", async ({ db, user, text, body }) => {
    const assignment = find(db.assignments, text("assignment_id"), seesAssignment(db, user));
    if (assignment.status !== "published" || (assignment.deadline && new Date(assignment.deadline) < new Date())) fail(409, "assignment_closed");
    const previous = db.submissions.find((item) => item.assignment_id === assignment.id && item.student_id === user.id);
    if (previous && previous.status !== "analysis_failed") fail(409, "already_submitted");
    const { file, type, text: content } = await readFile(body);
    const item: SubmissionRow = {
      ...newRow(), assignment_id: assignment.id, student_id: user.id, file_type: type, text: content, status: "analysing", error: null,
      ready_at: Date.now() + DELAY, analysis: null, questions: [], result: null,
    };
    await saveFile(item.id, file);
    if (previous) await deleteFile(previous.id);
    db.submissions = [...db.submissions.filter((work) => work !== previous), item];
    return { id: item.id };
  }],
  ["GET", "/submissions/:id", null, ({ db, user, id }) => {
    const item = find(db.submissions, id, seesSubmission(db, user));
    const teacher = user.role === "teacher";
    return {
      submission: submissionOut(db, item),
      // Анализ подсказывает ответы, поэтому студенту он не показывается
      analysis: teacher ? item.analysis : null,
      items: item.questions.map((question) => ({
        ...question, expected_answer: teacher ? question.expected_answer : null, evaluation_criteria: teacher ? question.evaluation_criteria : null,
      })),
      result: item.result,
    };
  }],
  ["POST", "/submissions/:id/answers", "student", ({ db, user, id, body }) => {
    const item = find(db.submissions, id, seesSubmission(db, user));
    if (item.status !== "awaiting_answers") fail(409, "already_submitted");
    const answers = new Map((body.answers as { question_id: string; answer_text: string }[]).map((row) => [row.question_id, row.answer_text.trim()]));
    if (!item.questions.every((question) => answers.get(question.id))) fail(422, "validation_error");
    for (const question of item.questions) question.answer_text = answers.get(question.id) ?? null;
    Object.assign(item, { status: "grading", error: null, ready_at: Date.now() + DELAY });
  }],
  ["POST", "/submissions/:id/retry", null, ({ db, user, id }) => {
    const item = find(db.submissions, id, seesSubmission(db, user));
    if (item.status !== "analysis_failed") fail(409, "conflict");
    Object.assign(item, { status: "analysing", error: null, ready_at: Date.now() + DELAY });
  }],
  ["PUT", "/submissions/:id/review", "teacher", ({ db, user, id, text, body }) => {
    const { result } = find(db.submissions, id, seesSubmission(db, user));
    if (!result) fail(409, "conflict");
    const total_score = Number(body.total_score);
    Object.assign(result ?? {}, {
      total_score, understanding_level: levelFor(total_score), review_status: body.status, teacher_comment: text("comment") || null,
    });
  }],

  ["GET", "/dashboard", null, ({ db, user }) => {
    if (user.role === "admin") {
      const people = (role: Role) => db.users.filter((item) => item.role === role).length;
      return { counts: { teachers: people("teacher"), all_students: people("student"), all_courses: db.courses.length, all_works: db.submissions.length } };
    }
    const courses = db.courses.filter((course) => visible(db, user, course.id, true));
    const works = db.submissions.filter(seesSubmission(db, user));
    if (user.role === "teacher") {
      const ids = new Set(courses.map((course) => course.id));
      return { counts: {
        courses: courses.length,
        students: new Set(db.enrollments.filter((item) => ids.has(item.course_id)).map((item) => item.student_id)).size,
        materials: db.documents.filter(seesDocument(db, user)).length,
        to_review: works.filter((item) => item.result?.review_status === "pending").length,
      } };
    }
    return { counts: {
      courses: courses.length,
      assignments: db.assignments.filter((item) =>
        seesAssignment(db, user)(item) && item.status === "published" && !works.some((work) => work.assignment_id === item.id)).length,
      tests: db.tests.filter((test) =>
        seesTest(db, user)(test) && !db.attempts.some((item) => item.test_id === test.id && item.student_id === user.id)).length,
      to_answer: works.filter((item) => item.status === "awaiting_answers").length,
    } };
  }],
  ["GET", "/analytics", "teacher", ({ db, user }) => {
    const levels = { low: 0, medium: 0, high: 0 };
    for (const { result } of db.submissions.filter(seesSubmission(db, user))) if (result) levels[result.understanding_level] += 1;
    return {
      levels,
      courses: db.courses.filter((course) => course.teacher_id === user.id).sort((a, b) => a.title.localeCompare(b.title)).map((course) => {
        const works = db.submissions.flatMap((item) =>
          item.result && assignmentOf(db, item.assignment_id).course_id === course.id ? [item.result.total_score] : []);
        const tests = new Set(db.tests.filter((test) => test.course_id === course.id).map((test) => test.id));
        const attempts = db.attempts.flatMap((item) => (tests.has(item.test_id) && item.score !== null ? [item.score] : []));
        return {
          course_id: course.id, course_title: course.title, checked_works: works.length, average_score: average(works),
          test_attempts: attempts.length, average_test_score: average(attempts),
        };
      }),
    };
  }],

  ["GET", "/admin/users", "admin", ({ db, query }) => {
    const search = (query.get("q") ?? "").trim().toLowerCase();
    const role = query.get("role");
    const page = Number(query.get("page") ?? 1);
    const found = newest(db.users).filter((user) =>
      (!role || user.role === role) && `${user.full_name}\n${user.email}`.toLowerCase().includes(search));
    return {
      items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(adminUserOut), total: found.length,
      page_count: Math.max(1, Math.ceil(found.length / PAGE_SIZE)),
    };
  }],
  ["POST", "/admin/users", "admin", async (context) => adminUserOut(await newUser(context))],
  ["GET", "/admin/users/:id", "admin", ({ db, id }) => userDetail(db, find(db.users, id, () => true))],
  ["PATCH", "/admin/users/:id", "admin", (context) => {
    const user = otherUser(context);
    const { role, is_active } = context.body;
    if (role && role !== user.role) {
      if (userDetail(context.db, user).has_data) fail(409, "user_has_data");
      user.role = role as Role;
    }
    if (context.text("full_name")) user.full_name = context.text("full_name");
    if (typeof is_active === "boolean") user.is_active = is_active;
  }],
  ["POST", "/admin/users/:id/password", "admin", async (context) => {
    otherUser(context).password_hash = await hashPassword(String(context.body.new_password));
  }],
  ["DELETE", "/admin/users/:id", "admin", (context) => {
    const user = otherUser(context);
    if (userDetail(context.db, user).has_data) fail(409, "user_has_data");
    context.db.users = context.db.users.filter((item) => item !== user);
  }],
  ["GET", "/admin/courses", "admin", ({ db }) =>
    newest(db.courses).map((course) => {
      const count = (rows: { course_id: string }[]) => rows.filter((row) => row.course_id === course.id).length;
      return {
        id: course.id, title: course.title, language: course.language, created_at: course.created_at, teacher_id: course.teacher_id,
        teacher_name: nameOf(db, course.teacher_id), student_count: count(db.enrollments), material_count: count(db.documents),
        test_count: count(db.tests), assignment_count: count(db.assignments),
      };
    })],
];

const compiled = routes.map(([method, path, role, handler]) => ({
  method, role, handler, pattern: new RegExp(`^${path.replace(/:(\w+)/g, "(?<$1>[^/]+)")}$`),
}));

/** Вкладки работают по очереди, чтобы не затереть изменения друг друга. */
function exclusive<T>(work: (db: Db) => Promise<{ result: T; changed: boolean }>): Promise<T> {
  return navigator.locks.request("ustodai-trial", async () => {
    const saved = await loadDb();
    const db = saved ?? (await seedDb(hashPassword));
    if (finishDueWork(db) || !saved) await saveDb(db);
    // Если действие завершится ошибкой, изменения не сохранятся
    const { result, changed } = await work(db);
    if (changed) await saveDb(db);
    return result;
  }) as Promise<T>;
}

export function handle(method: Method, url: string, input?: FormData | object): Promise<unknown> {
  const [path, search] = url.split("?");
  const body: Record<string, unknown> = input instanceof FormData ? Object.fromEntries(input) : { ...input };
  const text = (name: string) => String(body[name] ?? "").trim();
  return exclusive(async (db) => {
    if (path === "/auth/logout") {
      localStorage.removeItem(SESSION);
      return { result: null, changed: false };
    }
    if (path === "/auth/register") {
      if (body.role !== "teacher" && body.role !== "student") fail(422, "validation_error");
      const user = await newUser({ db, text, body });
      signIn(user);
      return { result: userOut(user), changed: true };
    }
    if (path === "/auth/login") {
      const email = text("email").toLowerCase();
      const user = db.users.find((item) => item.email === email);
      if (!user || !(await passwordMatches(String(body.password), user.password_hash))) throw new TrialError(401, "bad_credentials");
      if (!user.is_active) fail(403, "account_blocked");
      signIn(user);
      return { result: userOut(user), changed: false };
    }
    const user = currentUser(db);
    for (const route of compiled) {
      const match = route.method === method ? route.pattern.exec(path) : null;
      if (!match) continue;
      if (route.role && route.role !== user.role) fail(403, "forbidden");
      const { id = "", sub = "" } = match.groups ?? {};
      const result = await route.handler({ db, user, id, sub, query: new URLSearchParams(search), text, body });
      return { result: result ?? null, changed: method !== "GET" };
    }
    return missing();
  });
}

/** Файлы, которые на сервере отдаёт API: лекции, работы и экспорт тестов. */
export function download(path: string): Promise<{ file: Blob; name: string }> {
  return exclusive(async (db) => {
    const user = currentUser(db);
    const [, kind, id, action, format] = path.split("/");
    if (kind === "tests" && action === "export" && user.role === "teacher") {
      const test = find(db.tests, id, seesTest(db, user));
      const file = exportTest(test, format, courseOf(db, test.course_id).language) ?? missing();
      return { result: { file, name: `${test.title}.${format}` }, changed: false };
    }
    if (kind === "documents") {
      const item = find(db.documents, id, seesDocument(db, user));
      return { result: { file: (await loadFile(id)) ?? missing(), name: `${item.title}.${item.file_type}` }, changed: false };
    }
    if (kind !== "submissions") return missing();
    const item = find(db.submissions, id, seesSubmission(db, user));
    const name = `${nameOf(db, item.student_id)} - ${assignmentOf(db, item.assignment_id).title}.${item.file_type}`;
    return { result: { file: (await loadFile(id)) ?? missing(), name }, changed: false };
  });
}

/** Вход в готовый пример одной кнопкой. */
export function enterDemo(role: Role): Promise<void> {
  return exclusive(async (db) => {
    const user = db.users.find((item) => item.email === DEMO_EMAILS[role]) ?? fail(404, "not_found");
    if (!user.is_active) fail(403, "account_blocked");
    signIn(user);
    return { result: undefined, changed: false };
  });
}

export async function resetTrial(): Promise<void> {
  await navigator.locks.request("ustodai-trial", eraseAll);
  localStorage.removeItem(SESSION);
}
