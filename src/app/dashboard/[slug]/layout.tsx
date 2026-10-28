import { Suspense } from "react";
import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard-shell";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Agenda",
  robots: PRIVATE_ROBOTS,
};

export default function DashboardLayout({ children }: LayoutProps<"/dashboard/[slug]">) {
  return (
    <Suspense fallback={<p className="px-4 py-10 text-sm text-muted-foreground">Cargando el panel…</p>}>
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
