/** Состояние установки приложения (PWA) вне React: событие браузера приходит один раз. */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    ustodaiInstall?: InstallPromptEvent | null;
  }
}

/** "prompt": браузер готов установить. "ios": нужна подсказка, кнопки установки там нет. */
export type InstallMode = "prompt" | "ios" | "none";

const CHANGE = "ustodai-install";
const HIDDEN_UNTIL = "ustodai_install_hidden_until";
const HIDE_DAYS = 14;

/**
 * Встраивается в начало страницы: событие может прийти раньше, чем загрузится React.
 */
export const captureScript = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.ustodaiInstall=e;dispatchEvent(new Event("${CHANGE}"))});addEventListener("appinstalled",function(){window.ustodaiInstall=null;dispatchEvent(new Event("${CHANGE}"))})`;

function isHidden(): boolean {
  try {
    return Number(localStorage.getItem(HIDDEN_UNTIL)) > Date.now();
  } catch {
    return false;
  }
}

export function getInstallMode(): InstallMode {
  const installed =
    matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true);
  if (installed || isHidden()) return "none";
  if (window.ustodaiInstall) return "prompt";
  // iPad представляется как Mac, его выдаёт сенсорный экран
  const isIos =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return isIos ? "ios" : "none";
}

export function subscribeInstall(onChange: () => void): () => void {
  window.addEventListener(CHANGE, onChange);
  return () => window.removeEventListener(CHANGE, onChange);
}

export function hideInstall(): void {
  try {
    localStorage.setItem(HIDDEN_UNTIL, String(Date.now() + HIDE_DAYS * 24 * 60 * 60 * 1000));
  } catch {
    // Хранилище запрещено: сообщение скроется до следующего открытия
  }
  window.ustodaiInstall = null;
  window.dispatchEvent(new Event(CHANGE));
}

export async function install(): Promise<void> {
  const event = window.ustodaiInstall;
  if (!event) return;
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === "dismissed") {
    hideInstall();
    return;
  }
  // Событие одноразовое
  window.ustodaiInstall = null;
  window.dispatchEvent(new Event(CHANGE));
}
