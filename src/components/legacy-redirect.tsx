"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export function LegacyRedirect() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params.slug;

  useEffect(() => {
    if (slug) router.replace(`/${slug}`);
  }, [slug, router]);

  return <p className="mx-auto max-w-5xl px-4 py-10 text-sm text-muted-foreground">Abriendo el espacio…</p>;
}
