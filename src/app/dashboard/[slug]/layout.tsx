import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard-shell";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard/[slug]">) {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Cargando el panel…</p>}>
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
