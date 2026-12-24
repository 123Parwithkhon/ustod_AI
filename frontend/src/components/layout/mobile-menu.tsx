"use client";

import { Menu, X } from "lucide-react";
import Link from "@/lib/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { NavLink } from "./site-header";

type Props = { links: NavLink[]; label: string; openLabel: string; closeLabel: string };

export function MobileMenu({ links, label, openLabel, closeLabel }: Props) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <div className="lg:hidden">
      <Button
        ref={buttonRef}
        variant="ghost"
        className="size-10"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </Button>
      <nav
        id="mobile-menu"
        aria-label={label}
        hidden={!open}
        className="absolute inset-x-0 top-full border-b bg-background px-4 py-3 shadow-lg sm:px-6"
      >
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            onClick={() => setOpen(false)}
            className="flex min-h-12 items-center rounded-lg px-3 font-medium hover:bg-muted"
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
