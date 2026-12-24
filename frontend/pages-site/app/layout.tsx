import type { ReactNode } from "react";

import "@fontsource-variable/inter";

import "./globals.css";

export default function PagesLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" className="h-full scroll-smooth antialiased motion-reduce:scroll-auto" data-scroll-behavior="smooth">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
