/** Замена next/navigation: адрес берётся из решётки, а не с сервера. */
import { useSyncExternalStore } from "react";

import { currentPage, onPageChange, refreshPage } from "./location";

export class Redirect extends Error {
  constructor(readonly path: string) {
    super(`Redirect: ${path}`);
  }
}
export class NotFound extends Error {}

export function redirect(path: string): never {
  throw new Redirect(path);
}
export function notFound(): never {
  throw new NotFound();
}

const router = { refresh: refreshPage };
export const useRouter = () => router;
export const usePathname = () => useSyncExternalStore(onPageChange, () => currentPage().split("?")[0], () => "/dashboard");
