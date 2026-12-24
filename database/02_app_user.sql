-- Отдельный пользователь MySQL для backend. Доступ только к базе ustodai,
-- поэтому остальные ваши базы для приложения недоступны.
-- Замените CHANGE_ME на свой пароль и укажите его же в backend/.env.
-- Не сохраняйте настоящий пароль в этом файле.

CREATE USER 'ustodai_app'@'localhost' IDENTIFIED BY 'CHANGE_ME';
CREATE USER 'ustodai_app'@'127.0.0.1' IDENTIFIED BY 'CHANGE_ME';

GRANT SELECT, INSERT, UPDATE, DELETE ON ustodai.* TO 'ustodai_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON ustodai.* TO 'ustodai_app'@'127.0.0.1';
