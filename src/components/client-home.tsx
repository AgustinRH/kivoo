"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FavoriteMark } from "@/components/favorite-mark";
import { Field } from "@/components/field";
import { BookingStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StarScore } from "@/components/star-score";
import { apiFetch } from "@/lib/api-client";
import { NICHE_LABEL, formatDateTime } from "@/lib/format";
import type { BookingStatusName, NicheName } from "@/lib/types";

type ClientBooking = {
  id: string;
  tenantName: string;
  tenantSlug: string;
  niche: NicheName;
  serviceName: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatusName;
  cancelToken: string;
};

type VenueCard = {
  name: string;
  slug: string;
  niche: NicheName;
  address: string | null;
  accentColor: string;
  ratingAverage: number;
  ratingCount: number;
};

type CatalogVenue = VenueCard & { services: { name: string }[] };

type ClientHomeData = {
  name: string;
  email: string;
  favorites: VenueCard[];
  upcoming: ClientBooking[];
  history: ClientBooking[];
};

const TABS = [
  { id: "explorar", label: "Explorar" },
  { id: "citas", label: "Mis citas" },
  { id: "favoritos", label: "Favoritos" },
  { id: "historial", label: "Historial" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ClientHome({
  initialHome,
  initialCatalog,
}: {
  initialHome: ClientHomeData;
  initialCatalog: CatalogVenue[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const tab = tabFrom(params.get("tab"));
  const [search, setSearch] = useState("");
  const [niche, setNiche] = useState<NicheName | "ALL">("ALL");
  const [favorites, setFavorites] = useState(initialHome.favorites);
  const [pending, setPending] = useState(false);
  const niches = [...new Set(initialCatalog.map((venue) => venue.niche))];
  const visible = filterCatalog(initialCatalog, search, niche);
  const favoriteSlugs = new Set(favorites.map((venue) => venue.slug));

  function openTab(next: TabId) {
    router.replace(next === "explorar" ? "/cuenta" : `/cuenta?tab=${next}`, { scroll: false });
  }

  function setFavorite(venue: VenueCard, active: boolean) {
    setFavorites((current) => {
      if (!active) return current.filter((item) => item.slug !== venue.slug);
      if (current.some((item) => item.slug === venue.slug)) return current;
      return [venue, ...current];
    });
  }

  async function logout() {
    setPending(true);
    try {
      await apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Tu cuenta</p>
          <h1 className="text-2xl font-medium tracking-tight">{initialHome.name}</h1>
          <p className="text-sm text-muted-foreground">{initialHome.email}</p>
        </div>
        <Button type="button" variant="outline" disabled={pending} onClick={() => void logout()}>
          {pending ? "Saliendo…" : "Cerrar sesión"}
        </Button>
      </div>
      <div role="tablist" aria-label="Tu cuenta" className="grid grid-cols-4 gap-1 rounded-xl border bg-card p-1">
        {TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`cuenta-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`cuenta-panel-${item.id}`}
              onClick={() => openTab(item.id)}
              className={`min-h-11 rounded-lg px-1 text-xs font-medium tracking-wide uppercase sm:text-sm ${selected ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted"}`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {tab === "explorar" ? (
        <section role="tabpanel" id="cuenta-panel-explorar" aria-labelledby="cuenta-tab-explorar" className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Busca un local y abre su página para reservar o valorarlo. El corazón lo guarda en Favoritos.</p>
          <Field label="Buscar" htmlFor="catalog-search">
            <Input
              id="catalog-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nombre, dirección o servicio"
              autoComplete="off"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant={niche === "ALL" ? "default" : "outline"} className="min-h-11" onClick={() => setNiche("ALL")}>
              Todos
            </Button>
            {niches.map((item) => (
              <Button key={item} type="button" variant={niche === item ? "default" : "outline"} className="min-h-11" onClick={() => setNiche(item)}>
                {NICHE_LABEL[item]}
              </Button>
            ))}
          </div>
          {visible.length === 0 ? <p className="text-sm text-muted-foreground">Ningún local o servicio coincide con la búsqueda.</p> : null}
          <ul className="grid gap-3 sm:grid-cols-2">
            {visible.map((venue) => (
              <VenueItem
                key={venue.slug}
                venue={venue}
                favorite={favoriteSlugs.has(venue.slug)}
                onFavorite={(active) => setFavorite(venue, active)}
              />
            ))}
          </ul>
        </section>
      ) : null}
      {tab === "citas" ? (
        <BookingSection
          panel="citas"
          empty="No tienes citas pendientes."
          bookings={initialHome.upcoming}
        />
      ) : null}
      {tab === "favoritos" ? (
        <section role="tabpanel" id="cuenta-panel-favoritos" aria-labelledby="cuenta-tab-favoritos" className="flex flex-col gap-3">
          {favorites.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no has guardado ningún local. Márcalo con el corazón en Explorar.</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {favorites.map((venue) => (
                <VenueItem key={venue.slug} venue={venue} favorite onFavorite={(active) => setFavorite(venue, active)} />
              ))}
            </ul>
          )}
        </section>
      ) : null}
      {tab === "historial" ? (
        <BookingSection
          panel="historial"
          empty="Todavía no hay citas pasadas, anuladas o completadas."
          bookings={initialHome.history}
        />
      ) : null}
    </main>
  );
}

function VenueItem({
  venue,
  favorite,
  onFavorite,
}: {
  venue: VenueCard;
  favorite: boolean;
  onFavorite: (active: boolean) => void;
}) {
  return (
    <li className="relative">
      <Link
        href={`/${venue.slug}`}
        className="flex min-h-36 flex-col gap-3 rounded-xl border bg-card p-4 pr-16 hover:bg-muted"
        style={{ borderTopColor: venue.accentColor, borderTopWidth: 3 }}
      >
        <span className="text-lg font-medium">{venue.name}</span>
        <span className="text-sm text-muted-foreground">{venue.address ?? "Sin dirección"}</span>
        <StarScore average={venue.ratingAverage} count={venue.ratingCount} />
      </Link>
      <div className="absolute top-3 right-3">
        <FavoriteMark slug={venue.slug} active={favorite} onChange={onFavorite} />
      </div>
    </li>
  );
}

function filterCatalog(venues: CatalogVenue[], search: string, niche: NicheName | "ALL") {
  const query = fold(search.trim());
  return venues.flatMap((venue) => {
    if (niche !== "ALL" && venue.niche !== niche) return [];
    if (!query) return [venue];
    const venueHit =
      fold(venue.name).includes(query) ||
      fold(venue.address ?? "").includes(query) ||
      fold(NICHE_LABEL[venue.niche]).includes(query) ||
      venue.services.some((service) => fold(service.name).includes(query));
    return venueHit ? [venue] : [];
  });
}

function fold(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function tabFrom(value: string | null): TabId {
  if (value === "citas" || value === "favoritos" || value === "historial") return value;
  return "explorar";
}

function BookingSection({
  panel,
  empty,
  bookings,
}: {
  panel: "citas" | "historial";
  empty: string;
  bookings: ClientBooking[];
}) {
  return (
    <section role="tabpanel" id={`cuenta-panel-${panel}`} aria-labelledby={`cuenta-tab-${panel}`} className="flex flex-col gap-3">
      {bookings.length === 0 ? <p className="text-sm text-muted-foreground">{empty}</p> : null}
      <ul className="flex flex-col gap-3">
        {bookings.map((booking) => (
          <li key={booking.id} className="flex flex-col gap-2 rounded-xl border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium">{booking.serviceName}</p>
              <p className="text-sm text-muted-foreground">
                <Link href={`/${booking.tenantSlug}`} className="underline-offset-4 hover:underline">{booking.tenantName}</Link>
                {" · "}
                {formatDateTime(booking.startsAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <BookingStatusBadge status={booking.status} />
              <Link href={`/cita/${booking.cancelToken}`} className="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline">
                Ver cita
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
