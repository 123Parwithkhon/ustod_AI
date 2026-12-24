# UstodAI

Платформа для преподавателей: учебные материалы из лекций и проверка того, насколько студент понимает свою работу.

- `frontend/`: Next.js, TypeScript, Tailwind CSS, shadcn/ui
- `backend/`: Python 3.12, FastAPI, SQLAlchemy
- `database/`: SQL-скрипты для MySQL 8.0, выполняются в SQLyog

## Быстрый запуск

Когда база уже создана: включите OSPanel и дважды щёлкните `start.bat`.

## Первый запуск

### 1. База данных

1. Запустите OSPanel (модуль MySQL-8.0).
2. В SQLyog создайте подключение: host `127.0.0.1`, port `3306`, user `root` и ваш пароль root.
3. Откройте `database/01_schema.sql` и выполните все запросы. Появится база `ustodai` с 15 таблицами.
4. Откройте `database/02_app_user.sql`, замените `CHANGE_ME` в двух местах на свой пароль и выполните. Файл с паролем не сохраняйте.
5. Укажите тот же пароль в `backend/.env`, строка `DB_PASSWORD`.
6. Для AI-функций впишите туда же ключ `OPENAI_API_KEY` с platform.openai.com. Модель задаёт `OPENAI_MODEL`. Без ключа остальная платформа работает.
7. Перезапустите backend.

8. Создайте администратора: дважды щёлкните `create-admin.bat` и введите почту, имя и пароль. Тот же файл меняет забытый пароль администратора.

Если таблицы были созданы раньше, до появления администратора, выполните ещё `database/03_admin.sql`. Данные сохранятся.

### 2. Backend

```powershell
cd backend
.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

На новом компьютере сначала:

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
copy .env.example .env
```

### 3. Frontend (во втором терминале)

```powershell
cd frontend
npm.cmd run dev
```

На новом компьютере сначала: `npm.cmd install` и `copy .env.example .env.local`.

Сайт: http://localhost:3000. Проверка связи: http://localhost:3000/status. Документация API: http://127.0.0.1:8000/docs (только при `DEBUG=true`).

## Архитектура

Браузер → Next.js → `/api/v1/*` → FastAPI → MySQL. Браузер не обращается к базе и AI напрямую.

MySQL заменяет Supabase, поэтому его функции выполняет backend:

| Supabase | Здесь |
| --- | --- |
| Auth | FastAPI: пароли Argon2, JWT в httpOnly cookie |
| Row Level Security | `app/services/access.py`: каждая запись ищется вместе с владельцем, есть тесты на чужой доступ |
| Storage | Папка `backend/storage`, файлы отдаются только через API |

### Структура

```
backend/app/
  main.py          точка входа, обработка ошибок
  models.py        таблицы SQLAlchemy
  core/            настройки, база, пароли и вход, лимиты запросов
  api/routes/      маршруты: вход, курсы, материалы, тесты, работы, сводка, администрирование
  schemas/         проверка запросов и ответов (Pydantic)
  services/        права доступа, файлы, экспорт, фоновые задачи
  ai/              провайдер AI, промпты и проверка ответов

frontend/src/
  app/(site)/      лендинг, вход, регистрация, состояние системы
  app/(app)/       кабинеты преподавателя, студента и администратора
  components/      ui (shadcn), app (кабинет), landing, layout
  i18n/            тексты на русском и таджикском
  lib/             запросы к API, схемы Zod, формы
```

## Роли

- **Преподаватель** регистрируется сам, создаёт курсы, материалы, тесты и задания, проверяет работы.
- **Студент** регистрируется сам и видит курсы, на которые его добавил преподаватель.
- **Администратор** создаётся через `create-admin.bat` или другим администратором. Видит пользователей и список курсов, меняет роли и пароли, блокирует вход. Тексты работ и ответы студентов ему не показываются.

Аккаунт с курсами или работами нельзя удалить или перевести на другую роль, можно только заблокировать.

## Проверки

```powershell
cd backend;  .venv\Scripts\python.exe -m pytest; .venv\Scripts\python.exe -m ruff check .
cd frontend; npm.cmd run lint; npx.cmd tsc --noEmit; npm.cmd run build
```

Полный тест пути преподавателя и студента требует отдельного MySQL. База `ustodai_test` на нём удаляется и создаётся заново:

```powershell
$env:TEST_DB_PORT="3306"; $env:TEST_DB_USER="root"; $env:TEST_DB_PASSWORD="..."
.venv\Scripts\python.exe -m pytest
```

## Перед публикацией в интернете

- `DEBUG=false`, `COOKIE_SECURE=true`, сайт только по HTTPS.
- Резервные копии базы и папки `backend/storage`.
- Фоновые задачи и лимиты запросов живут в памяти одного процесса: запускайте backend с одним worker.
- Почта при регистрации не подтверждается, и любой может выбрать роль преподавателя.

## Установка как приложения

Сайт предлагает установить себя сам. На компьютере и Android работает кнопка «Установить», на iPhone показывается подсказка. После «Не сейчас» сообщение не появляется 14 дней.

- Код: `frontend/src/lib/install.ts`, `frontend/src/components/layout/install-prompt.tsx`, `frontend/public/sw.js`.
- Установка доступна на `localhost` и на сайтах с HTTPS. По адресу вида `http://192.168.x.x` браузер её не предложит.
- Приложению нужен работающий сервер: без связи оно показывает страницу «Нет связи».

## Пробный режим на GitHub Pages

На https://123parwithkhon.github.io/ustod_AI/ можно зарегистрироваться или войти в готовый пример и пройти весь путь преподавателя, студента и администратора. GitHub Pages не запускает Python и MySQL, поэтому там работает замена:

- Данные лежат в браузере (IndexedDB). На другом устройстве их не видно, очистка данных сайта удаляет всё.
- Вместо AI простая программа выбирает предложения из лекции и сравнивает слова. Смысл она не понимает.
- Это не защищённый режим: данные доступны любому, кто пользуется этим браузером. Настоящие пароли и личные данные вводить нельзя.
- Готовые аккаунты: `teacher@example.com`, `student@example.com`, `admin@example.com`, пароль `demo12345`.

Экраны берутся из `frontend/src`, а сервер заменяют `frontend/pages-site/trial` и `frontend/pages-site/browser`. Если меняете API backend, повторите изменение в `trial/backend.ts`. Страница обновляется сама после каждой отправки изменений в `main` (`.github/workflows/pages.yml`). В настройках репозитория должно быть выбрано Settings → Pages → Source: GitHub Actions. Локальная сборка: `npm run build:pages`.
