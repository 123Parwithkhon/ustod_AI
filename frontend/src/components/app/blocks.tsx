import Link from "@/lib/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 aria-invalid:border-destructive disabled:opacity-60";

export function PageHeader({ title, text, children }: { title: string; text?: string | null; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight break-words sm:text-3xl">{title}</h1>
        {text && <p className="mt-1.5 max-w-2xl text-muted-foreground">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Card({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card p-5 shadow-sm sm:p-6", className)}>
      {title && <h2 className="mb-4 text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed bg-card p-6 text-muted-foreground">{children}</p>;
}

const tones = {
  neutral: "bg-muted text-foreground",
  blue: "bg-accent text-accent-foreground",
  good: "bg-success/10 text-success",
  bad: "bg-destructive/10 text-destructive",
};
export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex rounded-md px-2 py-0.5 text-sm font-medium whitespace-nowrap", tones[tone])}>
      {children}
    </span>
  );
}

/** Раскрывающийся блок с формой или подробностями. */
export function Disclosure({ label, children, primary }: { label: string; children: ReactNode; primary?: boolean }) {
  return (
    <details className="group min-w-0">
      <summary
        className={cn(
          "inline-flex min-h-10 cursor-pointer list-none items-center rounded-lg px-4 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden",
          primary
            ? "bg-primary text-primary-foreground hover:bg-primary/85"
            : "border bg-background hover:bg-muted",
        )}
      >
        {label}
      </summary>
      <div className="mt-3 rounded-xl border bg-card p-5 sm:p-6">{children}</div>
    </details>
  );
}

export function RowLink({ href, title, meta, children }: { href: string; title: string; meta?: ReactNode; children?: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border bg-card p-4 shadow-sm transition-colors outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-5"
      >
        <span className="min-w-0">
          <span className="block font-semibold break-words">{title}</span>
          {meta && <span className="mt-0.5 block text-sm text-muted-foreground">{meta}</span>}
        </span>
        {children && <span className="flex flex-wrap gap-2">{children}</span>}
      </Link>
    </li>
  );
}

/** Простая разметка конспектов: # заголовок, ## раздел, - пункт. HTML не вставляется. */
export function RichText({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (!items.length) return;
    blocks.push(
      <ul key={blocks.length} className="list-disc space-y-1 pl-5">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>,
    );
    items = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("- ")) {
      items.push(line.slice(2));
      continue;
    }
    flush();
    if (!line) continue;
    const key = blocks.length;
    if (line.startsWith("## ")) blocks.push(<h4 key={key} className="pt-2 font-semibold">{line.slice(3)}</h4>);
    else if (line.startsWith("# ")) blocks.push(<h3 key={key} className="text-lg font-bold">{line.slice(2)}</h3>);
    else blocks.push(<p key={key}>{line}</p>);
  }
  flush();
  return <div className="space-y-2 leading-relaxed break-words">{blocks}</div>;
}
