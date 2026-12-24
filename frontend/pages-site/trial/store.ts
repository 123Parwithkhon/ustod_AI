/** Хранилище пробного режима: всё лежит в IndexedDB этого браузера и никуда не отправляется. */
import type {
  Assignment, PracticalCase, Question, SubmissionDetail, User,
} from "@/lib/api/schemas";

type Language = User["preferred_language"];
type FileType = "pdf" | "docx";
type Status = "pending" | "processing" | "completed" | "failed";
type Row = { id: string; created_at: string };

export type UserRow = User & Row & { password_hash: string; is_active: boolean };
export type CourseRow = Row & { teacher_id: string; title: string; description: string; language: Language };
export type DocumentRow = Row & {
  course_id: string; title: string; file_type: FileType; original_language: Language; is_published: boolean; text: string;
};
export type SummaryRow = Row & { document_id: string; content: string; language: Language };
export type CaseRow = Row & Pick<PracticalCase, "title" | "description" | "evaluation_criteria"> & {
  document_id: string; expected_solution: string;
};
export type QuestionRow = Pick<Question, "id" | "question_text" | "question_type" | "difficulty" | "options"> & {
  correct_indexes: number[]; reference_answer: string; explanation: string;
};
export type TestRow = Row & {
  course_id: string; document_id: string | null; title: string; description: string;
  status: "draft" | "published"; questions: QuestionRow[];
};
export type AttemptRow = Row & {
  test_id: string; student_id: string; answers: Record<string, number[] | string>;
  results: Record<string, { score: number; feedback: string | null }> | null; score: number | null; ready_at: number;
};
export type JobRow = Row & {
  document_id: string; kind: "summary" | "test" | "case"; language: Language;
  processing_status: Status; processing_error: string | null; ready_at: number;
};
export type AssignmentRow = Row & Pick<Assignment, "title" | "assignment_type" | "deadline" | "status"> & {
  course_id: string; description: string;
};
export type ControlQuestion = {
  id: string; position: number; question_text: string; difficulty: "easy" | "medium" | "hard";
  expected_answer: string; evaluation_criteria: string[];
  answer_text: string | null; score: number | null; feedback: string | null;
};
export type SubmissionRow = Row & {
  assignment_id: string; student_id: string; file_type: FileType; text: string;
  status: "analysing" | "analysis_failed" | "awaiting_answers" | "grading" | "done"; error: string | null; ready_at: number;
  analysis: SubmissionDetail["analysis"]; questions: ControlQuestion[];
  result: (NonNullable<SubmissionDetail["result"]> & {
    total_score: number; understanding_level: "low" | "medium" | "high"; review_status: "pending" | "reviewed" | "flagged";
  }) | null;
};

export type Db = {
  users: UserRow[]; courses: CourseRow[]; enrollments: { course_id: string; student_id: string; joined_at: string }[];
  documents: DocumentRow[]; summaries: SummaryRow[]; cases: CaseRow[]; tests: TestRow[]; attempts: AttemptRow[];
  jobs: JobRow[]; assignments: AssignmentRow[]; submissions: SubmissionRow[];
};

export const emptyDb = (): Db => ({
  users: [], courses: [], enrollments: [], documents: [], summaries: [], cases: [], tests: [], attempts: [],
  jobs: [], assignments: [], submissions: [],
});

const NAME = "ustodai-trial";
const STORE = "data";

function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(NAME, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const result = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(result.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const loadDb = () => run<Db | undefined>("readonly", (store) => store.get("db") as IDBRequest<Db | undefined>);
export const saveDb = (db: Db) => run("readwrite", (store) => store.put(db, "db"));
export const loadFile = (id: string) =>
  run<Blob | undefined>("readonly", (store) => store.get(`file:${id}`) as IDBRequest<Blob | undefined>);
export const saveFile = (id: string, file: Blob) => run("readwrite", (store) => store.put(file, `file:${id}`));
export const deleteFile = (id: string) => run("readwrite", (store) => store.delete(`file:${id}`));
export const eraseAll = () => run("readwrite", (store) => store.clear());
