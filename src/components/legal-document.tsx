import type { ReactNode } from "react";
import Link from "next/link";

const LINKS = [
  { href: "/aviso-legal", label: "Aviso legal" },
  { href: "/privacidad", label: "Privacidad" },
  { href: "/cookies", label: "Cookies" },
  { href: "/condiciones", label: "Condiciones" },
  { href: "/encargado", label: "Encargado" },
] as const;

export function IdentityGap() {
  return (
    <aside className="mt-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
      <p className="font-medium">Borrador. Falta la identidad del responsable.</p>
      <p className="mt-1">
        Aquí irán el nombre o la razón social, el NIF o CIF, el domicilio y el email de contacto. Hasta que eso esté publicado en el aviso legal, este texto no es definitivo y el registro no pide aceptarlo.
      </p>
    </aside>
  );
}

export function LegalDocument({
  title,
  lede,
  draft = false,
  children,
}: {
  title: string;
  lede?: ReactNode;
  draft?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
      {draft ? <IdentityGap /> : null}
      {lede ? <div className="mt-6 text-sm leading-7 text-muted-foreground">{lede}</div> : null}
      <div className="mt-8 space-y-8 text-sm leading-7 text-muted-foreground">{children}</div>
      <nav className="mt-10 flex flex-wrap gap-4 border-t pt-6 text-sm">
        {LINKS.map((item) => (
          <Link key={item.href} href={item.href} className="text-foreground underline-offset-4 hover:underline">
            {item.label}
          </Link>
        ))}
      </nav>
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-medium text-foreground">{title}</h2>
      <div className="mt-2 space-y-3">{children}</div>
    </section>
  );
}
