import type { ReactNode } from "react";

import CaregiverShell from "./_components/CaregiverShell";

export default function CaregiverLayout({ children }: { children: ReactNode }) {
  return <CaregiverShell>{children}</CaregiverShell>;
}
