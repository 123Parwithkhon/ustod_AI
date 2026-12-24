import { appTg } from "./app/tg";
import { landingTg } from "./landing/tg";
import type { Dictionary } from "./ru";

export const tg: Dictionary = {
  meta: {
    title: "UstodAI: маводи таълимӣ ва санҷиши дониш",
    description:
      "Платформа барои омӯзгорон: конспект, тест ва кейсҳо аз лексияҳои шумо ва санҷиши он, ки донишҷӯ кори худро то чӣ андоза мефаҳмад.",
  },
  nav: {
    label: "Навигатсияи асосӣ",
    materials: "Имкониятҳо",
    shield: "AI-Shield",
    steps: "Тарзи кор",
    faq: "Саволҳо",
    status: "Ҳолати система",
    openMenu: "Кушодани меню",
    closeMenu: "Пӯшидани меню",
    language: "Забони интерфейс",
  },
  landing: landingTg,
  app: appTg,
  status: {
    title: "Ҳолати система",
    text: "Саҳифа ҳар дафъа ҳангоми кушодан пайвастро бо сервер ва базаи маълумот месанҷад.",
    api: "Сервери API",
    database: "Базаи маълумоти MySQL",
    refresh: "Аз нав санҷидан",
    states: {
      ok: "Кор мекунад",
      unavailable: "Дастнорас",
      schema_missing: "Ҷадвалҳо нестанд",
      unknown: "Номаълум",
    },
    hints: {
      api: "Backend-ро дар порти 8000 ба кор андозед ва BACKEND_URL-ро дар frontend/.env.local санҷед.",
      database: "MySQL-ро дар OSPanel ба кор андозед ва логину паролро дар backend/.env санҷед.",
      schema: "Файли database/01_schema.sql-ро дар SQLyog иҷро кунед. Агар ҷадвалҳо пештар сохта шуда бошанд, database/03_admin.sql-ро иҷро кунед.",
    },
  },
  install: {
    title: "Барномаи UstodAI-ро насб кунед",
    text: "Он дар равзанаи алоҳида кушода мешавад ва нишонааш дар экрани дастгоҳ пайдо мешавад.",
    ios: "Дар браузер «Поделиться»-ро пахш кунед, баъд «На экран „Домой“»-ро.",
    install: "Насб кардан",
    later: "Ҳоло не",
    understood: "Фаҳмо",
  },
  footer: "Платформаи таълимӣ барои омӯзгорон ва донишҷӯён",
  notFound: { title: "Саҳифа ёфт нашуд", back: "Ба саҳифаи асосӣ" },
};
