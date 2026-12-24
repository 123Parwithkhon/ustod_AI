import { z } from "zod";

const language = z.enum(["ru", "tg"]);
const status = z.enum(["pending", "processing", "completed", "failed"]);
const difficulty = z.enum(["easy", "medium", "hard"]);
const level = z.enum(["low", "medium", "high"]);
const reviewStatus = z.enum(["pending", "reviewed", "flagged"]);

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  full_name: z.string(),
  role: z.enum(["teacher", "student", "admin"]),
  preferred_language: language,
});

export const adminUserSchema = userSchema.extend({ is_active: z.boolean(), created_at: z.string() });

export const adminUserPageSchema = z.object({
  items: z.array(adminUserSchema),
  total: z.number(),
  page_count: z.number(),
});

export const adminUserDetailSchema = adminUserSchema.extend({
  course_count: z.number(),
  work_count: z.number(),
  attempt_count: z.number(),
  has_data: z.boolean(),
});

export const adminCourseSchema = z.object({
  id: z.string(),
  title: z.string(),
  language,
  created_at: z.string(),
  teacher_id: z.string(),
  teacher_name: z.string(),
  student_count: z.number(),
  material_count: z.number(),
  test_count: z.number(),
  assignment_count: z.number(),
});

export const courseSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  language,
  created_at: z.string(),
  teacher_name: z.string(),
  student_count: z.number(),
});

export const courseStudentSchema = z.object({
  id: z.string(),
  full_name: z.string(),
  email: z.string(),
  joined_at: z.string(),
});

export const documentSchema = z.object({
  id: z.string(),
  course_id: z.string(),
  course_title: z.string(),
  title: z.string(),
  file_type: z.enum(["pdf", "docx"]),
  original_language: language,
  is_published: z.boolean(),
  created_at: z.string(),
});

export const caseSchema = z.object({
  id: z.string(),
  document_id: z.string(),
  document_title: z.string(),
  title: z.string(),
  description: z.string(),
  expected_solution: z.string().nullable(),
  evaluation_criteria: z.array(
    z.object({ name: z.string(), weight: z.number(), description: z.string() }),
  ),
  created_at: z.string(),
});

export const testSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  status: z.enum(["draft", "published"]),
  course_id: z.string(),
  course_title: z.string(),
  document_id: z.string().nullable(),
  question_count: z.number(),
  attempt_count: z.number(),
  created_at: z.string(),
  my_score: z.number().nullable(),
  my_status: status.nullable(),
});

export const documentDetailSchema = z.object({
  document: documentSchema,
  text_preview: z.string().nullable(),
  summaries: z.array(
    z.object({ id: z.string(), content: z.string(), language, created_at: z.string() }),
  ),
  cases: z.array(caseSchema),
  tests: z.array(testSchema),
  jobs: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(["summary", "test", "case"]),
      language,
      processing_status: status,
      processing_error: z.string().nullable(),
      created_at: z.string(),
    }),
  ),
  ai_configured: z.boolean(),
});

export const questionSchema = z.object({
  id: z.string(),
  position: z.number(),
  question_text: z.string(),
  question_type: z.enum(["single_choice", "multiple_choice", "open_answer"]),
  difficulty,
  options: z.array(z.string()),
  correct_indexes: z.array(z.number()).nullable(),
  reference_answer: z.string().nullable(),
  explanation: z.string().nullable(),
});

export const testDetailSchema = z.object({
  test: testSchema,
  questions: z.array(questionSchema),
  attempts: z.array(
    z.object({
      id: z.string(),
      student_name: z.string(),
      processing_status: status,
      processing_error: z.string().nullable(),
      score: z.number().nullable(),
      answers: z.record(z.string(), z.union([z.array(z.number()), z.string()])),
      results: z
        .record(z.string(), z.object({ score: z.number(), feedback: z.string().nullable() }))
        .nullable(),
      created_at: z.string(),
    }),
  ),
});

export const assignmentSchema = z.object({
  id: z.string(),
  course_id: z.string(),
  course_title: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  assignment_type: z.enum(["essay", "coursework", "report", "other"]),
  deadline: z.string().nullable(),
  status: z.enum(["draft", "published", "closed"]),
  created_at: z.string(),
  submission_count: z.number(),
  my_submission_id: z.string().nullable(),
});

export const submissionSchema = z.object({
  id: z.string(),
  assignment_id: z.string(),
  assignment_title: z.string(),
  course_id: z.string(),
  course_title: z.string(),
  student_name: z.string(),
  file_type: z.enum(["pdf", "docx"]),
  state: z.enum([
    "analysing",
    "analysis_failed",
    "awaiting_answers",
    "grading",
    "grading_failed",
    "done",
  ]),
  error: z.string().nullable(),
  total_score: z.number().nullable(),
  understanding_level: level.nullable(),
  review_status: reviewStatus.nullable(),
  created_at: z.string(),
});

export const submissionDetailSchema = z.object({
  submission: submissionSchema,
  analysis: z
    .object({
      topic: z.string(),
      problem: z.string(),
      theses: z.array(z.string()),
      arguments: z.array(z.string()),
      methods: z.array(z.string()),
      conclusions: z.array(z.string()),
      concepts: z.array(z.object({ term: z.string(), meaning: z.string() })),
    })
    .nullable(),
  items: z.array(
    z.object({
      id: z.string(),
      position: z.number(),
      question_text: z.string(),
      difficulty,
      answer_text: z.string().nullable(),
      score: z.number().nullable(),
      feedback: z.string().nullable(),
      expected_answer: z.string().nullable(),
      evaluation_criteria: z.array(z.string()).nullable(),
    }),
  ),
  result: z
    .object({
      ai_feedback: z.string(),
      strengths: z.array(z.string()).nullable(),
      weaknesses: z.array(z.string()).nullable(),
      recommendations: z.array(z.string()).nullable(),
      teacher_comment: z.string().nullable(),
    })
    .nullable(),
});

export const dashboardSchema = z.object({ counts: z.record(z.string(), z.number()) });

export const analyticsSchema = z.object({
  levels: z.object({ low: z.number(), medium: z.number(), high: z.number() }),
  courses: z.array(
    z.object({
      course_id: z.string(),
      course_title: z.string(),
      checked_works: z.number(),
      average_score: z.number().nullable(),
      test_attempts: z.number(),
      average_test_score: z.number().nullable(),
    }),
  ),
});

export type User = z.infer<typeof userSchema>;
export type Course = z.infer<typeof courseSchema>;
export type PracticalCase = z.infer<typeof caseSchema>;
export type Test = z.infer<typeof testSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Assignment = z.infer<typeof assignmentSchema>;
export type Submission = z.infer<typeof submissionSchema>;
export type SubmissionDetail = z.infer<typeof submissionDetailSchema>;
export type Analytics = z.infer<typeof analyticsSchema>;
