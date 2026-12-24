/**
 * Маршруты пробного режима лежат после решётки: /app/#/courses/123.
 * GitHub Pages отдаёт только готовые файлы и не знает адресов вида /courses/123.
 */
export const openPage = (path: string): void => {
  if (window.location.hash === `#${path}`) refreshPage();
  else window.location.hash = path;
};

const REFRESH = "ustodai-refresh";
export const refreshPage = (): void => {
  window.dispatchEvent(new Event(REFRESH));
};

export function onPageChange(listener: () => void): () => void {
  window.addEventListener("hashchange", listener);
  window.addEventListener(REFRESH, listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener(REFRESH, listener);
  };
}

/** Текущий адрес внутри приложения вместе с параметрами. */
export function currentPage(): string {
  const page = window.location.hash.slice(1);
  return page.startsWith("/") && page !== "/" ? page : "/dashboard";
}
