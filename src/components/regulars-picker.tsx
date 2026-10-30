"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

type Regular = {
  name: string;
  phone: string | null;
  visits: number;
  lastVisit: string;
  lastService: string;
};

export function RegularsPicker({
  slug,
  name,
  phone,
  onPick,
}: {
  slug: string;
  name: string;
  phone: string;
  onPick: (person: { name: string; phone: string }) => void;
}) {
  const [people, setPeople] = useState<Regular[]>([]);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    void apiFetch<{ people: Regular[] }>(`/api/tenants/${slug}/customers`)
      .then((payload) => {
        if (active) setPeople(payload.people);
      })
      .catch(() => {
        if (active) setPeople([]);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const needle = `${name} ${phone}`.trim().toLowerCase();
  const digits = phone.replace(/\D/g, "");
  const matches = people
    .filter((person) => {
      if (!needle) return true;
      const haystack = `${person.name} ${person.phone ?? ""}`.toLowerCase();
      if (haystack.includes(needle)) return true;
      return digits.length >= 3 && (person.phone ?? "").replace(/\D/g, "").includes(digits);
    })
    .slice(0, 6);
  if (matches.length === 0) return null;

  return (
    <div className="flex flex-col gap-1 sm:col-span-2">
      <p className="text-sm">Quien ya ha venido</p>
      <ul className="flex flex-col gap-1">
        {matches.map((person) => (
          <li key={`${person.name}:${person.phone ?? ""}:${person.lastVisit}`}>
            <button
              type="button"
              className="flex w-full min-h-11 items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-left text-sm"
              onClick={() => onPick({ name: person.name, phone: person.phone ?? "" })}
            >
              <span>
                {person.name}
                {person.phone ? ` · ${person.phone}` : ""}
              </span>
              <span className="text-xs text-muted-foreground">
                {person.visits === 1 ? "1 visita" : `${person.visits} visitas`}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
