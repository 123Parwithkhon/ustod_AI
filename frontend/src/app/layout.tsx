import type { Metadata } from "next";

// Шрифт хранится в проекте. Набор cyrillic-ext содержит таджикские Ғ, Ӣ, Қ, Ӯ, Ҳ, Ҷ.
import "@fontsource-variable/inter";

import { TextProvider } from "@/components/app/text-provider";
import { getI18n } from "@/i18n/server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.title, description: t.meta.description };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, t } = await getI18n();
  return (
    <html
      lang={locale}
      className="h-full scroll-smooth antialiased motion-reduce:scroll-auto"
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full">
        <TextProvider texts={{ ui: t.app.ui, errors: t.app.errors }}>{children}</TextProvider>
      </body>
    </html>
  );
}
