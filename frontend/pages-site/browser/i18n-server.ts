/** Замена @/i18n/server. Тексты про AI исправлены: в пробном режиме его нет. */
import type { Locale } from "@/i18n/config";
import { ru, type Dictionary } from "@/i18n/ru";
import { tg } from "@/i18n/tg";
import { readLocale } from "./locale";

function withTrialTexts(t: Dictionary, trial: { generate: string; upload: string; preliminary: string; errors: Record<string, string> }): Dictionary {
  const { materials, works, shield, errors } = t.app;
  return {
    ...t,
    app: {
      ...t.app,
      materials: { ...materials, generateText: trial.generate },
      works: { ...works, uploadHint: trial.upload },
      shield: { ...shield, preliminary: trial.preliminary },
      errors: { ...errors, ...trial.errors },
    },
  };
}

const dictionaries: Record<Locale, Dictionary> = {
  ru: withTrialTexts(ru, {
    generate: "В пробном режиме материалы составляет простая программа: берёт предложения из лекции и не переводит их. Проверьте результат. В полной версии это делает AI.",
    upload: "Программа выберет мысли из работы и задаст пять вопросов по ней. Заменить файл потом нельзя.",
    preliminary: "Оценка пробная: программа сравнивает слова, а не смысл. Итог определяет преподаватель.",
    errors: {
      trial_text: "Для пробного режима в тексте мало разных предложений. Возьмите текст подлиннее, хотя бы на страницу",
      internal_error: "Не получилось сохранить. Проверьте, что в браузере есть свободное место, и попробуйте ещё раз",
    },
  }),
  tg: withTrialTexts(tg, {
    generate: "Дар реҷаи санҷишӣ маводро барномаи оддӣ месозад: ҷумлаҳоро аз лексия мегирад ва тарҷума намекунад. Натиҷаро санҷед. Дар нусхаи пурра инро AI мекунад.",
    upload: "Барнома фикрҳоро аз кор интихоб карда, панҷ савол медиҳад. Баъд файлро иваз кардан мумкин нест.",
    preliminary: "Баҳо санҷишӣ аст: барнома калимаҳоро муқоиса мекунад, на маъноро. Натиҷаро омӯзгор муайян мекунад.",
    errors: {
      trial_text: "Барои реҷаи санҷишӣ дар матн ҷумлаҳои гуногун каманд. Матни дарозтар гиред, ақаллан як саҳифа",
      internal_error: "Сабт карда нашуд. Санҷед, ки дар браузер ҷойи холӣ ҳаст, ва аз нав кӯшиш кунед",
    },
  }),
};

export async function getI18n(): Promise<{ locale: Locale; t: Dictionary }> {
  const locale = readLocale();
  return { locale, t: dictionaries[locale] };
}
