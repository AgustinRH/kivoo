"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { useAccountSession } from "@/components/use-account-session";
import { ApiClientError, apiFetch } from "@/lib/api-client";

export function FavoriteMark({
  slug,
  active,
  onChange,
}: {
  slug: string;
  active: boolean;
  onChange?: (active: boolean) => void;
}) {
  const [on, setOn] = useState(active);
  const [pending, setPending] = useState(false);
  const shown = onChange ? active : on;

  async function toggle() {
    if (pending) return;
    const next = !shown;
    setOn(next);
    onChange?.(next);
    setPending(true);
    try {
      const result = await apiFetch<{ favorite: boolean }>("/api/account/favorites", {
        method: "POST",
        body: JSON.stringify({ slug }),
      });
      setOn(result.favorite);
      if (result.favorite !== next) onChange?.(result.favorite);
    } catch (caught) {
      setOn(!next);
      onChange?.(!next);
      if (!(caught instanceof ApiClientError)) return;
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      aria-pressed={shown}
      aria-label={shown ? "Quitar de favoritos" : "Guardar en favoritos"}
      disabled={pending}
      onClick={() => void toggle()}
      className={`inline-flex size-11 items-center justify-center rounded-lg border bg-card shadow-sm ${shown ? "text-rose-600" : "text-muted-foreground"}`}
    >
      <Heart className="size-5" fill={shown ? "currentColor" : "none"} />
    </button>
  );
}

export function FavoritePlace({ slug }: { slug: string }) {
  const session = useAccountSession();
  const [active, setActive] = useState<boolean | null>(null);

  useEffect(() => {
    if (session?.role !== "CLIENT") return;
    let live = true;
    void apiFetch<{ venues: { slug: string }[] }>("/api/account/favorites")
      .then((payload) => {
        if (live) setActive(payload.venues.some((venue) => venue.slug === slug));
      })
      .catch(() => {
        if (live) setActive(null);
      });
    return () => {
      live = false;
    };
  }, [session?.role, slug]);

  if (session?.role !== "CLIENT" || active === null) return null;
  return <FavoriteMark slug={slug} active={active} />;
}
