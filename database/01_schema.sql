-- UstodAI: схема базы данных (MySQL 8.0.16+)
-- Запуск в SQLyog: File > Open, затем "Execute All Queries" (Ctrl+F9).
-- Скрипт ничего не удаляет: если таблица уже есть, он остановится с ошибкой.
--
-- Время хранится в TIMESTAMP (внутри MySQL это UTC). Backend работает
-- в UTC, а SQLyog показывает время в часовом поясе сервера.

CREATE DATABASE IF NOT EXISTS ustodai
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

USE ustodai;

-- 1. Пользователи. Вместо Supabase Auth хеш пароля хранится здесь.
CREATE TABLE users (
  id                 CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  email              VARCHAR(254) NOT NULL,
  password_hash      VARCHAR(255) NOT NULL,
  full_name          VARCHAR(200) NOT NULL,
  role               ENUM('teacher','student','admin') NOT NULL,
  preferred_language ENUM('ru','tg') NOT NULL DEFAULT 'ru',
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- 2. Курсы
CREATE TABLE courses (
  id          CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  teacher_id  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title       VARCHAR(255) NOT NULL,
  description TEXT NULL,
  language    ENUM('ru','tg') NOT NULL DEFAULT 'ru',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_courses_teacher (teacher_id, created_at),
  CONSTRAINT fk_courses_teacher FOREIGN KEY (teacher_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 3. Студенты курса
CREATE TABLE course_students (
  id         CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  course_id  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  student_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  joined_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_course_students (course_id, student_id),
  KEY ix_course_students_student (student_id),
  CONSTRAINT fk_course_students_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE,
  CONSTRAINT fk_course_students_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Лекции преподавателя. is_published: виден ли материал студентам.
CREATE TABLE documents (
  id                CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  teacher_id        CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  course_id         CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title             VARCHAR(255) NOT NULL,
  file_path         VARCHAR(500) NOT NULL,
  file_type         ENUM('pdf','docx') NOT NULL,
  original_language ENUM('ru','tg') NOT NULL,
  extracted_text    LONGTEXT NULL,
  processing_status ENUM('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
  processing_error  VARCHAR(500) NULL,
  is_published      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_documents_teacher (teacher_id, created_at),
  KEY ix_documents_course (course_id, is_published),
  CONSTRAINT fk_documents_teacher FOREIGN KEY (teacher_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_documents_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. AI-конспекты
CREATE TABLE summaries (
  id          CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  document_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  content     LONGTEXT NOT NULL,
  language    ENUM('ru','tg') NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_summaries_document (document_id, language),
  CONSTRAINT fk_summaries_document FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. Тесты. При удалении лекции тест остаётся (document_id = NULL).
CREATE TABLE tests (
  id          CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  teacher_id  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  course_id   CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  document_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  title       VARCHAR(255) NOT NULL,
  description TEXT NULL,
  status      ENUM('draft','published') NOT NULL DEFAULT 'draft',
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_tests_teacher (teacher_id, created_at),
  KEY ix_tests_course (course_id, status),
  KEY ix_tests_document (document_id),
  CONSTRAINT fk_tests_teacher FOREIGN KEY (teacher_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_tests_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE,
  CONSTRAINT fk_tests_document FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7. Вопросы теста. У открытого вопроса options = NULL, у остальных это массив.
CREATE TABLE questions (
  id             CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  test_id        CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  position       SMALLINT UNSIGNED NOT NULL,
  question_text  TEXT NOT NULL,
  question_type  ENUM('single_choice','multiple_choice','open_answer') NOT NULL,
  difficulty     ENUM('easy','medium','hard') NOT NULL,
  options        JSON NULL,
  correct_answer JSON NOT NULL,
  explanation    TEXT NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_questions_position (test_id, position),
  CONSTRAINT fk_questions_test FOREIGN KEY (test_id) REFERENCES tests (id) ON DELETE CASCADE,
  CONSTRAINT ck_questions_options CHECK (
    (question_type = 'open_answer' AND options IS NULL)
    OR (question_type <> 'open_answer' AND options IS NOT NULL AND JSON_TYPE(options) = 'ARRAY')
  )
) ENGINE=InnoDB;

-- 8. Практические кейсы. Сумму критериев (100%) проверяет backend.
CREATE TABLE practical_cases (
  id                  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  document_id         CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  teacher_id          CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title               VARCHAR(255) NOT NULL,
  description         TEXT NOT NULL,
  expected_solution   TEXT NOT NULL,
  evaluation_criteria JSON NOT NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_cases_document (document_id),
  KEY ix_cases_teacher (teacher_id, created_at),
  CONSTRAINT fk_cases_document FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE,
  CONSTRAINT fk_cases_teacher FOREIGN KEY (teacher_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 9. Задания для студентов
CREATE TABLE assignments (
  id              CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  teacher_id      CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  course_id       CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title           VARCHAR(255) NOT NULL,
  description     TEXT NULL,
  assignment_type ENUM('essay','coursework','report','other') NOT NULL,
  deadline        TIMESTAMP NULL,
  status          ENUM('draft','published','closed') NOT NULL DEFAULT 'draft',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_assignments_teacher (teacher_id, created_at),
  KEY ix_assignments_course (course_id, status),
  CONSTRAINT fk_assignments_teacher FOREIGN KEY (teacher_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT fk_assignments_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 10. Работы студентов. Курс или задание со сданными работами удалить нельзя.
CREATE TABLE submissions (
  id                CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  assignment_id     CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  student_id        CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  file_path         VARCHAR(500) NOT NULL,
  file_type         ENUM('pdf','docx') NOT NULL,
  extracted_text    LONGTEXT NULL,
  analysis          JSON NULL,
  processing_status ENUM('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
  processing_error  VARCHAR(500) NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_submissions_id_student (id, student_id),
  KEY ix_submissions_assignment (assignment_id, created_at),
  KEY ix_submissions_student (student_id, created_at),
  CONSTRAINT fk_submissions_assignment FOREIGN KEY (assignment_id) REFERENCES assignments (id) ON DELETE RESTRICT,
  CONSTRAINT fk_submissions_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 11. Контрольные вопросы AI-Shield: ровно 5 позиций на работу.
--     expected_answer и evaluation_criteria студенту не отдаются.
CREATE TABLE verification_questions (
  id                  CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  submission_id       CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  position            TINYINT UNSIGNED NOT NULL,
  question_text       TEXT NOT NULL,
  expected_answer     TEXT NOT NULL,
  evaluation_criteria JSON NULL,
  difficulty          ENUM('easy','medium','hard') NOT NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_verification_questions_position (submission_id, position),
  CONSTRAINT fk_verification_questions_submission FOREIGN KEY (submission_id) REFERENCES submissions (id) ON DELETE CASCADE,
  CONSTRAINT ck_verification_questions_position CHECK (position BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- 12. Ответы студента: один ответ на один вопрос
CREATE TABLE student_answers (
  id                       CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  verification_question_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  student_id               CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  answer_text              TEXT NOT NULL,
  score                    DECIMAL(5,2) NULL,
  feedback                 TEXT NULL,
  created_at               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_student_answers_question (verification_question_id),
  KEY ix_student_answers_student (student_id),
  CONSTRAINT fk_student_answers_question FOREIGN KEY (verification_question_id) REFERENCES verification_questions (id) ON DELETE CASCADE,
  CONSTRAINT fk_student_answers_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_student_answers_score CHECK (score BETWEEN 0 AND 100)
) ENGINE=InnoDB;

-- 13. Итог проверки. Составной ключ не даёт приписать результат чужой работе.
CREATE TABLE verification_results (
  id                    CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  submission_id         CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  student_id            CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  total_score           DECIMAL(5,2) NOT NULL,
  understanding_level   ENUM('low','medium','high') NOT NULL,
  ai_feedback           TEXT NOT NULL,
  strengths             JSON NULL,
  weaknesses            JSON NULL,
  recommendations       JSON NULL,
  teacher_review_status ENUM('pending','reviewed','flagged') NOT NULL DEFAULT 'pending',
  teacher_comment       TEXT NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_verification_results_submission (submission_id),
  KEY ix_verification_results_student (student_id, created_at),
  KEY ix_verification_results_status (teacher_review_status),
  CONSTRAINT fk_verification_results_submission FOREIGN KEY (submission_id, student_id) REFERENCES submissions (id, student_id) ON DELETE CASCADE,
  CONSTRAINT ck_verification_results_score CHECK (total_score BETWEEN 0 AND 100)
) ENGINE=InnoDB;

-- 14. Прохождение тестов студентами: одна попытка на тест
CREATE TABLE test_attempts (
  id                CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  test_id           CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  student_id        CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  answers           JSON NOT NULL,
  results           JSON NULL,
  score             DECIMAL(5,2) NULL,
  processing_status ENUM('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
  processing_error  VARCHAR(500) NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_test_attempts (test_id, student_id),
  KEY ix_test_attempts_student (student_id, created_at),
  CONSTRAINT fk_test_attempts_test FOREIGN KEY (test_id) REFERENCES tests (id) ON DELETE CASCADE,
  CONSTRAINT fk_test_attempts_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE RESTRICT,
  CONSTRAINT ck_test_attempts_score CHECK (score BETWEEN 0 AND 100)
) ENGINE=InnoDB;

-- 15. Задачи AI-генерации: по ним интерфейс показывает прогресс
CREATE TABLE generation_jobs (
  id                CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT (UUID()),
  document_id       CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  kind              ENUM('summary','test','case') NOT NULL,
  language          ENUM('ru','tg') NOT NULL,
  processing_status ENUM('pending','processing','completed','failed') NOT NULL DEFAULT 'pending',
  processing_error  VARCHAR(500) NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_generation_jobs_document (document_id, created_at),
  CONSTRAINT fk_generation_jobs_document FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE
) ENGINE=InnoDB;
