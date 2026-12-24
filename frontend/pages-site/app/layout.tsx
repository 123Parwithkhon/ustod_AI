import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "@fontsource-variable/inter";

import { captureScript } from "@/lib/install";
import "./globals.css";

export const viewport: Viewport = { themeColor: "#0d1d3d" };

export const metadata: Metadata = {
  applicationName: "UstodAI",
  appleWebApp: { capable: true, title: "UstodAI" },
};

export default function PagesLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" className="h-full scroll-smooth antialiased motion-reduce:scroll-auto" data-scroll-behavior="smooth">
      <body className="min-h-full">
        <script dangerouslySetInnerHTML={{ __html: captureScript }} />
        {children}
      </body>
    </html>
  );
}
