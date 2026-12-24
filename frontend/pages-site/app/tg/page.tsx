import type { Metadata } from "next";

import { tg } from "@/i18n/tg";
import { Showcase } from "../../showcase";

export const metadata: Metadata = tg.meta;

export default function Page() {
  return <Showcase locale="tg" />;
}
