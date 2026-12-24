/** 24.12.2026, 13:05 по времени Душанбе: формат одинаков для обоих языков. */
const dateTime = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Asia/Dushanbe",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export const formatDate = (value: string) => dateTime.format(new Date(value));
export const formatScore = (value: number) => String(Math.round(value * 10) / 10);
export const toOptions = (values: Record<string, string>) =>
  Object.entries(values).map(([value, label]) => ({ value, label }));
