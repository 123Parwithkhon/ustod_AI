/** Замена next/link: страницы кабинета ведут в пробный режим, остальные на готовые файлы. */
import type { ComponentProps } from "react";

import { basePath } from "../base-path";

const APP_PAGE = /^\/(login|register|dashboard|courses|materials|tests|cases|works|shield|analytics|assignments|check|results|settings|admin)(?=[/?]|$)/;

export default function Link({ href, ...props }: Omit<ComponentProps<"a">, "href"> & { href: string }) {
  const address = APP_PAGE.test(href) ? `${basePath}/app/#${href}` : href.startsWith("/") ? basePath + href : href;
  return <a href={address} {...props} />;
}
