import type { ReactNode } from "react";
import GuardianShell from "./_components/GuardianShell";

export default function GuardianLayout({ children }: { children: ReactNode }) {
  return <GuardianShell>{children}</GuardianShell>;
}