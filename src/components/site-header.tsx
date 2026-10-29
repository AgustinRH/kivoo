"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clientReturnPath, panelPath } from "@/lib/panel-path";
import { useAccountSession } from "@/components/use-account-session";

export function SiteHeader() {
  const pathname = usePathname();
  const session = useAccountSession();
  if (pathname === "/") return null;
  const home = panelPath(session) ?? "/";

  return (
    <header className="border-b bg-card print:hidden">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
        <Link href={home} className="inline-flex items-center">
          <Image src="/kivoo-logo.png" alt="Kivoo" width={1476} height={460} priority className="h-10 w-auto" />
        </Link>
        <div className="flex items-center gap-4">
          {session === undefined ? (
            <span className="inline-block h-5 w-16" aria-hidden />
          ) : session?.role === "CLIENT" ? (
            <Link href="/cuenta?tab=citas" className="text-sm font-medium">
              Mis citas
            </Link>
          ) : session === null ? (
            <Link href={`/login?entrada=cliente&next=${encodeURIComponent(clientReturnPath(pathname) ? pathname : "/cuenta")}`} className="text-sm font-medium">
              Iniciar sesión
            </Link>
          ) : null}
          <p className="hidden text-xs text-muted-foreground sm:block">Anticipos confirmados por Stripe</p>
        </div>
      </div>
    </header>
  );
}
