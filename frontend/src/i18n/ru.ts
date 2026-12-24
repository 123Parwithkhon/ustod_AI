import { appRu } from "./app/ru";
import { landingRu } from "./landing/ru";

export const ru = {
  meta: {
    title: "UstodAI: учебные материалы и проверка знаний",
    description:
      "Платформа для преподавателей: конспекты, тесты и кейсы из ваших лекций и проверка того, насколько студент понимает свою работу.",
  },
  nav: {
    label: "Основная навигация",
    materials: "Возможности",
    shield: "AI-Shield",
    steps: "Как работать",
    faq: "Вопросы",
    status: "Состояние системы",
    openMenu: "Открыть меню",
    closeMenu: "Закрыть меню",
    language: "Язык интерфейса",
  },
  landing: landingRu,
  app: appRu,
  status: {
    title: "Состояние системы",
    text: "Страница проверяет связь с сервером и базой данных при каждом открытии.",
    api: "Сервер API",
    database: "База данных MySQL",
    refresh: "Проверить снова",
    states: {
      ok: "Работает",
      unavailable: "Недоступно",
      schema_missing: "Нет нужных таблиц",
      unknown: "Неизвестно",
    },
    hints: {
      api: "Запустите backend на порту 8000 и проверьте BACKEND_URL в frontend/.env.local.",
      database: "Запустите MySQL в OSPanel и проверьте логин и пароль в backend/.env.",
      schema: "Выполните в SQLyog файл database/01_schema.sql. Если таблицы созданы раньше, выполните database/03_admin.sql.",
    },
  },
  install: {
    title: "Установите приложение UstodAI",
    text: "Откроется отдельным окном, а значок появится на экране устройства.",
    ios: "Нажмите «Поделиться» в браузере, затем «На экран „Домой“».",
    install: "Установить",
    later: "Не сейчас",
    understood: "Понятно",
  },
  footer: "Образовательная платформа для преподавателей и студентов",
  notFound: { title: "Страница не найдена", back: "На главную" },
};

export type Dictionary = typeof ru;
