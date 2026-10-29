"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Camera,
  Car,
  Check,
  Clock3,
  Dumbbell,
  Menu,
  Palette,
  Scissors,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useAccountSession } from "@/components/use-account-session";
import { panelPath } from "@/lib/panel-path";
import { PLANS, formatCount, formatMonthly } from "@/lib/plans";

const nav = [
  { href: "#beneficios", label: "Beneficios" },
  { href: "#nichos", label: "Nichos" },
  { href: "#precios", label: "Precios" },
];

const niches = [
  {
    title: "Estética, uñas y pestañas",
    text: "Manicura, pestañas y tratamientos. Protege tu tiempo solicitando una seña al reservar.",
    icon: Sparkles,
    oficio: "AESTHETICS",
  },
  {
    title: "Barberías y peluquerías",
    text: "Gestiona cortes, tintes y servicios largos sin solapamientos en tu agenda.",
    icon: Scissors,
    oficio: "BARBER",
  },
  {
    title: "Estudios de tatuaje y piercing",
    text: "Asegura tus horas de diseño y elimina las ausencias de última hora.",
    icon: Palette,
    oficio: "TATTOO",
  },
  {
    title: "Fotógrafos de estudio y eventos",
    text: "Garantiza el pago previo del alquiler de estudio o la reserva de sesiones de fotos.",
    icon: Camera,
    oficio: "PHOTO",
  },
  {
    title: "Entrenadores personales y fisioterapia",
    text: "Organiza tus sesiones 1 a 1 y consultas de salud con confirmación automática.",
    icon: Dumbbell,
    oficio: "TRAINING",
  },
  {
    title: "Detailing y mantenimiento de vehículos",
    text: "Evita huecos muertos en el taller asegurando los trabajos de larga duración.",
    icon: Car,
    oficio: "DETAILING",
  },
];

const sectorBadges = [
  { label: "Estética", icon: Sparkles },
  { label: "Barbería", icon: Scissors },
  { label: "Tatuaje", icon: Palette },
  { label: "Fotografía", icon: Camera },
  { label: "Entreno", icon: Dumbbell },
  { label: "Detailing", icon: Car },
];

const benefits = [
  {
    title: "Seña en servicios largos",
    text: "Microblading, tatuajes, sesiones de fotos o un detailing de varias horas: la cita espera a que Stripe confirme el depósito.",
    icon: ShieldCheck,
  },
  {
    title: "Reservas gratuitas en citas rápidas",
    text: "Un repaso, un corte corto o una consulta breve pueden confirmarse al momento, sin anticipo.",
    icon: CalendarClock,
  },
  {
    title: "Agenda 24/7",
    text: "El cliente elige día y hueco libre. La duración del servicio evita que un trabajo largo pise al siguiente.",
    icon: Clock3,
  },
];


export function LandingPage() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [empresa, setEmpresa] = useState(false);
  const session = useAccountSession();
  const panel = panelPath(session);
  const askDoor = !empresa && !session;

  useEffect(() => {
    if (!askDoor) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [askDoor]);

  return (
    <div className="bg-white text-[#0F172A]">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
          <Link href={panel ?? "/"} className="inline-flex items-center" onClick={() => setOpen(false)}>
            <Image src="/kivoo-logo.png" alt="Kivoo" width={1476} height={460} priority className="h-9 w-auto" />
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className="transition-colors hover:text-[#6366F1]">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="hidden md:block">
            <AccountLink panel={session === undefined ? undefined : panel} label={session?.role === "CLIENT" ? "Mis citas" : "Mi panel"} />
          </div>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full border border-slate-200 md:hidden"
            aria-expanded={open}
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
        {open ? (
          <div className="border-t border-slate-200 px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {nav.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-3 text-sm font-medium"
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </a>
              ))}
              <AccountLink panel={session === undefined ? undefined : panel} label={session?.role === "CLIENT" ? "Mis citas" : "Mi panel"} className="mt-2 justify-center" />
            </nav>
          </div>
        ) : null}
      </header>

      <main>
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-medium text-[#4F46E5]">
              <ShieldCheck className="size-3.5" />
              Anticipos confirmados por Stripe
            </p>
            <h1 className="mt-5 max-w-xl text-4xl font-semibold tracking-tight text-balance text-[#0F172A] sm:text-5xl">
              Seña en las citas largas. Reserva libre en las rápidas.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Exige un depósito para servicios largos, como un microblading o una sesión de fotos, o permite reservas gratuitas para citas rápidas. El cliente elige hueco y, si hay seña, la cita espera a Stripe.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {sectorBadges.map((sector) => {
                const Icon = sector.icon;
                return (
                  <li
                    key={sector.label}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700"
                  >
                    <Icon className="size-3.5 text-[#6366F1]" />
                    {sector.label}
                  </li>
                );
              })}
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex h-11 items-center justify-center rounded-full bg-[#6366F1] px-5 text-sm font-medium text-white transition duration-200 hover:bg-[#4F46E5]"
              >
                Crear mi espacio
              </Link>
              <a
                href="#precios"
                className="inline-flex h-11 items-center justify-center rounded-full border border-slate-200 px-5 text-sm font-medium text-[#0F172A] transition duration-200 hover:border-[#6366F1] hover:text-[#4F46E5]"
              >
                Ver precios
              </a>
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 shadow-sm sm:p-6">
            <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">Hoy · 18:30</p>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Anticipo cobrado</span>
              </div>
              <p className="mt-3 text-lg font-semibold">Corte y brushing</p>
              <p className="text-sm text-slate-500">Bruma · Barbería · 45 min</p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {["16:30", "18:30", "19:15"].map((hour) => (
                  <span
                    key={hour}
                    className={`rounded-xl border px-2 py-2 text-center text-sm ${hour === "18:30" ? "border-[#6366F1] bg-indigo-50 font-medium text-[#4F46E5]" : "border-slate-200 text-slate-600"}`}
                  >
                    {hour}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="nichos" className="scroll-mt-20 border-t border-slate-200 bg-slate-50">
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Oficios donde una ausencia deja el hueco vacío</h2>
            <p className="mt-2 max-w-2xl text-slate-600">
              Cada servicio lleva su duración. Tú decides si esa cita pide seña o se confirma gratis.
            </p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {niches.map((niche) => {
                const Icon = niche.icon;
                return (
                <Link
                  key={niche.title}
                  href={`/register?oficio=${niche.oficio}`}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 transition duration-200 hover:-translate-y-1 hover:border-[#6366F1] hover:shadow-lg"
                >
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-[#6366F1] transition duration-200 group-hover:bg-[#6366F1] group-hover:text-white">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold">{niche.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{niche.text}</p>
                </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section id="beneficios" className="scroll-mt-20">
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Beneficios clave</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {benefits.map((benefit) => {
                const Icon = benefit.icon;
                return (
                <article key={benefit.title} className="rounded-2xl border border-slate-200 p-5 transition duration-200 hover:-translate-y-1 hover:shadow-lg">
                  <Icon className="size-5 text-[#6366F1]" />
                  <h3 className="mt-4 text-base font-semibold">{benefit.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{benefit.text}</p>
                </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="precios" className="scroll-mt-20 border-t border-slate-200 bg-slate-50">
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Precios</h2>
            <p className="mt-2 max-w-2xl text-slate-600">Tres planes, de menos a más servicios y citas. Los tres incluyen 7 días gratis, página con tu marca y anticipos.</p>
            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {PLANS.map((plan) => {
                const highlighted = plan.key === "pro";
                const items = [
                  `Hasta ${plan.maxServices} servicios`,
                  `${formatCount(plan.maxBookingsPerMonth)} citas al mes`,
                  "Página de reservas con tu marca",
                  "Anticipos confirmados por Stripe",
                ];
                return (
                  <article
                    key={plan.key}
                    className={highlighted ? "rounded-3xl border border-[#6366F1] bg-[#0F172A] p-6 text-white shadow-lg" : "rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"}
                  >
                    <h3 className="text-lg font-semibold">{plan.name}</h3>
                    <p className={`mt-2 text-sm ${highlighted ? "text-slate-300" : "text-slate-600"}`}>{plan.audience}</p>
                    <p className="mt-4 text-4xl font-semibold tracking-tight">
                      {formatMonthly(plan.priceCents)}
                      <span className={`text-base font-medium ${highlighted ? "text-slate-300" : "text-slate-500"}`}>/mes</span>
                    </p>
                    <p className={`mt-2 text-sm ${highlighted ? "text-indigo-200" : "text-slate-500"}`}>Prueba gratuita de 7 días</p>
                    <ul className={`mt-6 space-y-3 text-sm ${highlighted ? "text-slate-200" : "text-slate-700"}`}>
                      {items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <Check className={`mt-0.5 size-4 shrink-0 ${highlighted ? "text-indigo-300" : "text-[#6366F1]"}`} />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={`/register?plan=${plan.key}`}
                      className="mt-8 inline-flex h-auto min-h-11 w-full items-center justify-center rounded-full bg-[#6366F1] px-4 py-2 text-center text-sm font-medium text-white transition duration-200 hover:bg-[#4F46E5]"
                    >
                      Empezar Prueba Gratis de 7 Días (luego {formatMonthly(plan.priceCents)}/mes)
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Kivoo</p>
          <nav className="flex flex-wrap gap-4">
            <Link href="/aviso-legal" className="transition-colors hover:text-[#0F172A]">Aviso legal</Link>
            <Link href="/privacidad" className="transition-colors hover:text-[#0F172A]">Privacidad</Link>
            <Link href="/cookies" className="transition-colors hover:text-[#0F172A]">Cookies</Link>
            <Link href="/condiciones" className="transition-colors hover:text-[#0F172A]">Condiciones</Link>
            <Link href="/encargado" className="transition-colors hover:text-[#0F172A]">Encargado</Link>
          </nav>
          <p>Español</p>
        </div>
      </footer>
      {askDoor ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 px-4">
          <div role="dialog" aria-modal="true" aria-labelledby="entrada-titulo" className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <h2 id="entrada-titulo" className="text-xl font-semibold tracking-tight">¿Cómo entras en Kivoo?</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Elige una opción para continuar.</p>
            <div className="mt-6 grid gap-3">
              <button
                type="button"
                className="inline-flex h-12 items-center justify-center rounded-full bg-[#6366F1] text-sm font-medium tracking-wide text-white transition duration-200 hover:bg-[#4F46E5]"
                onClick={() => router.push("/explorar")}
              >
                SOY CLIENTE
              </button>
              <button
                type="button"
                className="inline-flex h-12 items-center justify-center rounded-full border border-slate-200 text-sm font-medium tracking-wide text-[#0F172A] transition duration-200 hover:border-[#6366F1] hover:text-[#4F46E5]"
                onClick={() => setEmpresa(true)}
              >
                SOY EMPRESA
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AccountLink({ panel, label, className = "" }: { panel: string | null | undefined; label: string; className?: string }) {
  if (panel === undefined) {
    return <span className="inline-flex h-10 w-44" aria-hidden />;
  }
  return (
    <Link
      href={panel ?? "/login?entrada=empresa"}
      className={`inline-flex h-10 items-center rounded-full bg-[#6366F1] px-4 text-sm font-medium text-white transition duration-200 hover:bg-[#4F46E5] ${className}`}
    >
      {panel ? label : "Entrar al panel"}
    </Link>
  );
}
