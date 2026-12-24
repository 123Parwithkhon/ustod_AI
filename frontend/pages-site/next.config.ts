import path from "node:path";
import type { NextConfig } from "next";

// Витрина для GitHub Pages: только лендинг, без сервера, входа и базы.
// Компоненты и тексты общие с основным сайтом, из папки ../src.
const nextConfig: NextConfig = {
  output: "export",
  // Сайт открывается по адресу <имя>.github.io/<репозиторий>/
  basePath: process.env.PAGES_BASE_PATH ?? "/ustod_AI",
  trailingSlash: true,
  turbopack: {
    root: path.resolve(process.cwd()),
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
