import path from "node:path";
import type { NextConfig } from "next";

import { basePath } from "./base-path";

// Витрина для GitHub Pages: только лендинг, без сервера, входа и базы.
// Компоненты и тексты общие с основным сайтом, из папки ../src.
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
