// Иконки, service worker и страница «нет связи» общие с основным сайтом.
import { cpSync } from "node:fs";

cpSync("public", "pages-site/public", { recursive: true });
