/** Полная перезагрузка: в памяти не остаётся страниц прошлого пользователя. */
export function openPage(path: string): void {
  window.location.assign(path);
}
