import type { Metadata } from "next";

import { ru } from "@/i18n/ru";
import { Showcase } from "../showcase";

export const metadata: Metadata = ru.meta;

export default function Page() {
  return <Showcase locale="ru" />;
}
