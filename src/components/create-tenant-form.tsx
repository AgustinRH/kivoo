"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field } from "@/components/field";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { NICHE_LABEL, NICHE_SUMMARY, slugify } from "@/lib/format";
import { PUBLIC_NICHES, isPublicNiche, type CreatedTenant, type PublicNicheName } from "@/lib/types";

export function CreateTenantForm({ onCreated }: { onCreated: (tenant: CreatedTenant) => void }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [niche, setNiche] = useState<PublicNicheName>("BARBER");
  const [logoUrl, setLogoUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#1F4D3A");
  const [secondaryColor, setSecondaryColor] = useState("#F4F7F2");
  const [accentColor, setAccentColor] = useState("#E38B29");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const tenant = await apiFetch<CreatedTenant>("/api/tenants", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug,
          niche,
          logoUrl,
          primaryColor,
          secondaryColor,
          accentColor,
        }),
      });
      onCreated(tenant);
      setName("");
      setSlug("");
      setSlugTouched(false);
      setLogoUrl("");
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : "No se pudo crear el espacio");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Nombre" htmlFor="tenant-name">
        <Input
          id="tenant-name"
          value={name}
          required
          onChange={(event) => {
            const next = event.target.value;
            setName(next);
            if (!slugTouched) setSlug(slugify(next));
          }}
        />
      </Field>
      <Field label="Dirección" htmlFor="tenant-slug" hint="Se usa en la URL pública.">
        <Input
          id="tenant-slug"
          value={slug}
          required
          onChange={(event) => {
            setSlugTouched(true);
            setSlug(slugify(event.target.value));
          }}
        />
      </Field>
      <Field label="Nicho" hint={NICHE_SUMMARY[niche]}>
        <Select
          value={niche}
          onValueChange={(value) => {
            if (isPublicNiche(value)) setNiche(value);
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Elige un nicho" />
          </SelectTrigger>
          <SelectContent>
            {PUBLIC_NICHES.map((item) => (
              <SelectItem key={item} value={item}>
                {NICHE_LABEL[item]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <ColorField id="color-primary" label="Primario" value={primaryColor} onChange={setPrimaryColor} />
        <ColorField id="color-secondary" label="Secundario" value={secondaryColor} onChange={setSecondaryColor} />
        <ColorField id="color-accent" label="Acento" value={accentColor} onChange={setAccentColor} />
      </div>
      <Field label="Logo" htmlFor="tenant-logo" hint="Opcional. URL http o https.">
        <Input id="tenant-logo" type="url" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} />
      </Field>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Creando…" : "Crear espacio"}
      </Button>
    </form>
  );
}

function ColorField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} htmlFor={id}>
      <Input id={id} type="color" value={value} onChange={(event) => onChange(event.target.value)} className="h-9 p-1" />
    </Field>
  );
}
