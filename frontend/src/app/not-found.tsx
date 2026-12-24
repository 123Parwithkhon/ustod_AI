import Link from "@/lib/link";

import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold tracking-tight">{t.notFound.title}</h1>
      <Link href="/" className={buttonVariants({ className: "mt-6 h-10 px-4" })}>
        {t.notFound.back}
      </Link>
    </div>
  );
}
