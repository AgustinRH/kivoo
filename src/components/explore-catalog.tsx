"use client";

import { useState } from "react";
import Link from "next/link";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StarScore } from "@/components/star-score";
import { NICHE_LABEL } from "@/lib/format";
import type { NicheName } from "@/lib/types";

type CatalogVenue = {
  name: string;
  slug: string;
  niche: NicheName;
  address: string | null;
  accentColor: string;
  ratingAverage: number;
  ratingCount: number;
  services: { name: string }[];
};

export function ExploreCatalog({ venues }: { venues: CatalogVenue[] }) {
  const [search, setSearch] = useState("");
  const [niche, setNiche] = useState<NicheName | "ALL">("ALL");
  const niches = [...new Set(venues.map((venue) => venue.niche))];
  const visible = filterCatalog(venues, search, niche);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Explorar</h1>
          <p className="mt-1 text-sm text-muted-foreground">Elige un local para reservar. Entra con tu cuenta de cliente para guardar favoritos y ver tus citas.</p>
        </div>
        <Button nativeButton={false} render={<Link href="/login?entrada=cliente&next=/cuenta" />}>
          Entrar como cliente
        </Button>
      </div>
      <Field label="Buscar" htmlFor="explore-search">
        <Input
          id="explore-search"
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
          <li key={venue.slug}>
            <Link
              href={`/${venue.slug}`}
              className="flex min-h-36 flex-col gap-3 rounded-xl border bg-card p-4 hover:bg-muted"
              style={{ borderTopColor: venue.accentColor, borderTopWidth: 3 }}
            >
              <span className="text-lg font-medium">{venue.name}</span>
              <span className="text-sm text-muted-foreground">{venue.address ?? "Sin dirección"}</span>
              <StarScore average={venue.ratingAverage} count={venue.ratingCount} />
            </Link>
          </li>
        ))}
      </ul>
    </main>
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
