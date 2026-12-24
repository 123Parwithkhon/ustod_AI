// Иконки, service worker и страница «нет связи» общие с основным сайтом.
import { cpSync } from "node:fs";

cpSync("public", "pages-site/public", { recursive: true });
// Чтение PDF в пробном режиме идёт в отдельном потоке браузера
cpSync("node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs", "pages-site/public/pdf.worker.min.mjs");
