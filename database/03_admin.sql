-- Нужен, только если таблицы были созданы до появления администратора.
-- Новой базе этот файл не нужен: в 01_schema.sql всё уже есть.
-- Данные сохраняются. Второй запуск остановится с ошибкой Duplicate column, это безопасно.

USE ustodai;

ALTER TABLE users
  MODIFY COLUMN role ENUM('teacher','student','admin') NOT NULL,
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE AFTER preferred_language;
