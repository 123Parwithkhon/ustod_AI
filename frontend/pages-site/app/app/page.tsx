import type { Metadata } from "next";

import { TrialApp } from "../../trial/app";

export const metadata: Metadata = { title: "UstodAI", robots: { index: false } };

export default function Page() {
  return <TrialApp />;
}
