"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLink } from "@/components/brand-link";
import { useAccountSession } from "@/components/use-account-session";

export function SiteHeader() {
  const pathname = usePathname();
  const session = useAccountSession();
  if (pathname === "/") return null;
  const clientList = pathname === "/explorar" || pathname === "/cuenta";

  return (
    <header className="border-b bg-card print:hidden">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
        <BrandLink className="inline-flex items-center" imageClassName="h-10 w-auto" />
        <div className="flex items-center gap-4">
          {clientList || session?.role !== "CLIENT" ? null : (
            <Link href="/cuenta?tab=citas" className="text-sm font-medium">
              Mis citas
            </Link>
          )}
          <p className="hidden text-xs text-muted-foreground sm:block">Anticipos confirmados por Stripe</p>
        </div>
      </div>
    </header>
  );
}
