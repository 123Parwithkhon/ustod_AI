import { z } from "zod";

// Сообщения здесь: ключи словаря errors
const required = z.string().trim().min(1, "required").max(255, "too_long");
const optionalText = z.string().trim().max(10000, "too_long");
const longText = z.string().trim().min(1, "required").max(20000, "too_long");
const language = z.enum(["ru", "tg"]);
const email = z.email("email").max(254, "too_long");
const newPassword = z.string().min(8, "password").max(128, "too_long");
const name = z.string().trim().min(2, "required").max(200, "too_long");

const MAX_FILE = 20 * 1024 * 1024;
const file = z
  .custom<FileList>((value) => value instanceof FileList && value.length === 1, "file_required")
  .refine((files) => /\.(pdf|docx)$/i.test(files[0].name), "file_type")
  .refine((files) => files[0].size <= MAX_FILE, "file_too_large");

export const formSchemas = {
  login: z.object({ email, password: z.string().min(1, "required") }),
  register: z.object({
    full_name: name,
    email,
    password: newPassword,
    role: z.enum(["teacher", "student"], "required"),
  }),
  adminUser: z.object({
    full_name: name,
    email,
    password: newPassword,
    role: z.enum(["teacher", "student", "admin"], "required"),
  }),
  adminEdit: z.object({ full_name: name, role: z.enum(["teacher", "student", "admin"]).optional() }),
  adminPassword: z.object({ new_password: newPassword }),
  profile: z.object({ full_name: name, preferred_language: language }),
  password: z.object({ current_password: z.string().min(1, "required"), new_password: newPassword }),
  course: z.object({ title: required, description: optionalText, language }),
  student: z.object({ email }),
  document: z.object({ title: required, course_id: required, original_language: language, file }),
  documentTitle: z.object({ title: required }),
  summary: z.object({ content: longText }),
  test: z.object({ title: required, description: optionalText }),
  assignment: z.object({
    title: required,
    course_id: required,
    assignment_type: z.enum(["essay", "coursework", "report", "other"]),
    description: optionalText,
    deadline: z
      .string()
      .transform((value) => (value ? new Date(value).toISOString() : null)),
    status: z.enum(["draft", "published", "closed"]),
  }),
  submission: z.object({ file }),
  review: z.object({
    total_score: z.coerce.number("score").min(0, "score").max(100, "score"),
    status: z.enum(["pending", "reviewed", "flagged"]),
    comment: optionalText,
  }),
} as const;

export type FormName = keyof typeof formSchemas;
