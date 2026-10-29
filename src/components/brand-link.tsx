"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccountSession } from "@/components/use-account-session";
import { panelPath, type AccountSession } from "@/lib/panel-path";

export function BrandLink({
  className,
  imageClassName,
  onNavigate,
}: {
  className?: string;
  imageClassName: string;
  onNavigate?: () => void;
}) {
  const session = useAccountSession();
  const router = useRouter();
  const href = panelPath(session) ?? "/";

  async function onClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate?.();
    let next = href;
    try {
      const response = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
      const payload = (await response.json()) as { session?: AccountSession | null };
      next = panelPath(payload.session ?? null) ?? "/";
    } catch {
      next = href;
    }
    router.push(next);
  }

  return (
    <Link href={href} className={className} onClick={(event) => void onClick(event)}>
      <Image src="/kivoo-logo.png" alt="Kivoo" width={1476} height={460} priority className={imageClassName} />
    </Link>
  );
}
