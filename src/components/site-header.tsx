"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function SiteHeader() {
  const pathname = usePathname();
  if (pathname === "/") return null;

  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
        <Link href="/" className="inline-flex items-center">
          <Image src="/kivoo-logo.png" alt="Kivoo" width={1476} height={460} priority className="h-10 w-auto" />
        </Link>
        <p className="text-xs text-muted-foreground">Anticipos confirmados por Stripe</p>
      </div>
    </header>
  );
}
