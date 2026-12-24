import path from "node:path";
import type { NextConfig } from "next";

import { basePath } from "./base-path";

// Сайт для GitHub Pages: лендинг и пробный режим, который целиком работает в браузере.
// Страницы и тексты общие с основным сайтом, из папки ../src. Сервер, вход и навигация
// заменены файлами из ./browser, замены перечислены в paths файла tsconfig.json.
const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  turbopack: {
    root: path.resolve(process.cwd()),
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
