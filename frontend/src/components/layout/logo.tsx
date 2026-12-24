import Link from "@/lib/link";

export function Logo() {
  return (
    <Link href="/" className="rounded-md text-xl font-bold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      Ustod<span className="text-primary">AI</span>
    </Link>
  );
}
