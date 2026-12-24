/** Готовый пример, чтобы кабинеты не были пустыми при первом входе. */
import { makeCase, makeSummary, makeTest } from "./ai";
import { makeDocx } from "./export";
import { emptyDb, saveFile, type Db } from "./store";

export const DEMO_PASSWORD = "demo12345";
export const DEMO_EMAILS = { teacher: "teacher@example.com", student: "student@example.com", admin: "admin@example.com" };

const LECTURE = [
  "Водные ресурсы Таджикистана",
  "Водные ресурсы: это все запасы воды, которые человек может использовать.",
  "Большая часть рек Таджикистана начинается высоко в горах.",
  "Горные реки питаются талой водой снегов и ледников.",
  "Ледник: это многолетняя масса льда, которая медленно движется под своей тяжестью.",
  "Летом ледники тают быстрее, поэтому уровень воды в горных реках повышается.",
  "Потепление климата сначала увеличивает сток рек, потому что ледники тают сильнее.",
  "Позднее запас льда уменьшается, и сток рек постепенно сокращается.",
  "Водохранилище накапливает воду летом и отдаёт её в сухие месяцы.",
  "Гидроэлектростанции используют энергию падающей воды и вырабатывают электричество.",
  "Орошение полей требует много воды, особенно при выращивании хлопка.",
  "Капельное орошение подаёт воду прямо к корням растений и уменьшает потери.",
  "Старые каналы теряют часть воды, потому что она уходит в почву.",
  "Загрязнение рек снижает качество питьевой воды и вредит рыбам.",
  "Таким образом, водные ресурсы нужно беречь и планировать их использование заранее.",
];

export async function seedDb(hash: (password: string) => Promise<string>): Promise<Db> {
  const db = emptyDb();
  const now = new Date().toISOString();
  const row = () => ({ id: crypto.randomUUID(), created_at: now });
  const password_hash = await hash(DEMO_PASSWORD);
  const person = (role: keyof typeof DEMO_EMAILS, full_name: string) => ({
    ...row(), role, full_name, email: DEMO_EMAILS[role], password_hash, is_active: true, preferred_language: "ru" as const,
  });
  const teacher = person("teacher", "Преподаватель (пример)");
  const student = person("student", "Студент (пример)");
  db.users.push(person("admin", "Администратор (пример)"), student, teacher);

  const course = { ...row(), teacher_id: teacher.id, title: "География Таджикистана", description: "Пример курса", language: "ru" as const };
  db.courses.push(course);
  db.enrollments.push({ course_id: course.id, student_id: student.id, joined_at: now });

  const title = LECTURE[0];
  const text = LECTURE.join("\n");
  const lecture = {
    ...row(), course_id: course.id, title, text, file_type: "docx" as const, original_language: "ru" as const, is_published: true,
  };
  db.documents.push(lecture);
  await saveFile(lecture.id, makeDocx(LECTURE.map((line, index) => ({ text: line, bold: index === 0 }))));
  db.summaries.push({ ...row(), document_id: lecture.id, language: "ru", content: makeSummary(title, text, "ru") });
  db.tests.push({ ...row(), ...makeTest(title, text, "ru"), course_id: course.id, document_id: lecture.id, description: "", status: "published" });
  db.cases.push({ ...row(), document_id: lecture.id, ...makeCase(title, text, "ru") });
  db.assignments.push({
    ...row(), course_id: course.id, title: "Реферат о воде", assignment_type: "essay", deadline: null, status: "published",
    description: "Напишите реферат о водных ресурсах. Для пробы можно сдать файл лекции из раздела «Учебные материалы».",
  });
  return db;
}
