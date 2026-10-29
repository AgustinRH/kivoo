"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/field";
import { NICHE_FIELDS } from "@/lib/custom-fields";
import type { NicheName } from "@/lib/types";

export function NicheFields({
  niche,
  values,
  onChange,
}: {
  niche: NicheName;
  values: Record<string, string | boolean>;
  onChange: (name: string, value: string | boolean) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {NICHE_FIELDS[niche].map((field) => {
        const id = `field-${field.name}`;
        if (field.kind === "boolean") {
          return (
            <label key={field.name} className="flex items-center gap-2 text-sm sm:col-span-2">
              <Checkbox
                id={id}
                className="size-5"
                checked={values[field.name] === true}
                onCheckedChange={(checked) => onChange(field.name, checked)}
              />
              {field.label}
            </label>
          );
        }
        const current = values[field.name];
        const text = typeof current === "string" ? current : "";
        if (field.kind === "textarea") {
          return (
            <div key={field.name} className="sm:col-span-2">
              <Field label={field.label} htmlFor={id}>
                <Textarea id={id} value={text} onChange={(event) => onChange(field.name, event.target.value)} />
              </Field>
            </div>
          );
        }
        return (
          <Field key={field.name} label={field.label} htmlFor={id}>
            <Input
              id={id}
              type={field.kind === "number" ? "number" : field.kind === "url" ? "url" : "text"}
              inputMode={field.kind === "number" ? "decimal" : undefined}
              min={field.kind === "number" ? 0 : undefined}
              step={field.kind === "number" ? "any" : undefined}
              required={field.required}
              value={text}
              onChange={(event) => onChange(field.name, event.target.value)}
            />
          </Field>
        );
      })}
    </div>
  );
}
