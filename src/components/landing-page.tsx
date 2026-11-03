"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  CalendarPlus,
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
  Timer,
  Users,
  X,
} from "lucide-react";
import { CustomizationRequest } from "@/components/customization-request";
import { useAccountSession } from "@/components/use-account-session";
import { BrandLink } from "@/components/brand-link";
import { panelPath } from "@/lib/panel-path";
import { PLANS, formatMonthly } from "@/lib/plans";

const nav = [
  { href: "#silla", label: "Silla vacía" },
  { href: "#equipo", label: "Equipo" },
  { href: "#precios", label: "Precios" },
  { href: "#personalizar", label: "Personalizar" },
  { href: "#preguntas", label: "Preguntas" },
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

const pains = [
  {
    title: "Señas con Stripe",
    text: "Exige un depósito para servicios largos, como un microblading, un tatuaje o un detailing completo. Si no hay pago, no hay reserva.",
    icon: ShieldCheck,
  },
  {
    title: "Reservas express gratuitas",
    text: "Permite citas rápidas o revisiones al instante, sin obligar al cliente a pagar por adelantado.",
    icon: CalendarClock,
  },
  {
    title: "Margen entre citas",
    text: "Deja los minutos que necesitas al terminar una visita, para limpiar el puesto o preparar el material. La siguiente hora no sale hasta que pasa ese descanso.",
    icon: Clock3,
  },
];

const teamPoints = [
  {
    title: "Horarios independientes",
    text: "Cada persona tiene su calendario, sus servicios y su disponibilidad. Una cita no pisa el hueco de otra.",
    icon: Users,
  },
  {
    title: "Descanso automático",
    text: "Tú eliges los minutos libres entre una cita y la siguiente. Sirve para limpiar el box, preparar materiales o respirar.",
    icon: Timer,
  },
  {
    title: "La visita en el calendario",
    text: "Quien reserva puede guardar la cita en Google Calendar o descargar el archivo. El hueco ya está bloqueado en tu agenda.",
    icon: CalendarPlus,
  },
];

const planPoints = {
  esencial: ["Hasta 5 servicios", "80 citas al mes", "Página de reservas con tu marca", "Señas con Stripe"],
  pro: ["Hasta 15 servicios", "300 citas al mes", "Hasta 3 personas, cada una con su horario", "Señas con Stripe"],
  estudio: ["Hasta 50 servicios", "1.000 citas al mes", "Hasta 3 personas, cada una con su horario", "Señas con Stripe"],
} as const;

const flow = ["El cliente elige", "Stripe confirma la seña", "El hueco queda bloqueado en tu agenda"];

const faqs = [
  {
    title: "Gestión de citas y clientes",
    items: [
      {
        q: "¿Cómo evitamos que se solapen las citas de mis empleados?",
        a: "Cada persona tiene su propio horario. Kivoo usa la duración del servicio y bloquea ese hueco en su agenda, así que dos clientes no pueden quedar a la misma hora con la misma persona.",
      },
      {
        q: "¿Puedo dejar un tiempo de descanso entre cliente y cliente?",
        a: "Sí. En los ajustes indicas los minutos libres al terminar una cita, de 0 a 240. La página no ofrece la siguiente hora hasta que pasa ese descanso, para limpiar el puesto, preparar el material o respirar. El margen vale para todo el local.",
      },
      {
        q: "¿Qué pasa si un empleado tiene un compromiso personal o una cita médica?",
        a: "En el equipo marcas una ausencia con el día y las horas. Ese tramo deja de salir en la página y nadie puede reservarlo. El calendario personal de Google no cierra huecos en Kivoo por sí solo: lo cierras tú desde el panel.",
      },
    ],
  },
  {
    title: "Pagos, señas y Stripe",
    items: [
      {
        q: "¿Cómo se configuran las señas y los anticipos?",
        a: "Lo decides servicio a servicio. Un tatuaje o un tratamiento largo pueden exigir seña para confirmarse. Un corte corto o una revisión pueden reservarse sin pago previo.",
      },
      {
        q: "¿El dinero de las señas va a Kivoo?",
        a: "La seña no es la cuota del plan: es el anticipo del servicio y se cobra con Stripe. Hoy ese cobro entra en la cuenta de Stripe de Kivoo. Cada comercio todavía no tiene la suya conectada. La cita solo se confirma cuando Stripe avisa de que el pago está hecho.",
      },
      {
        q: "¿Qué pasa si un cliente me deja plantado en una cita sin seña?",
        a: "La marcas como ausencia en la agenda. No hay un recargo automático ni un enlace que impida volver a reservar. Para no ocupar la silla gratis, pon seña en los servicios largos: sin pago, no hay reserva.",
      },
    ],
  },
  {
    title: "Configuración y soporte",
    items: [
      {
        q: "¿Mis clientes necesitan descargarse alguna aplicación para reservar?",
        a: "No. Reservan en una página con tu marca, tu logo y tus colores, desde el móvil o el ordenador, en cualquier navegador.",
      },
      {
        q: "¿Tengo que firmar algún contrato de permanencia?",
        a: "No. Pruebas cualquier plan 7 días gratis. Si sigues, la cuota es mensual y puedes cancelar desde el panel: se abre Stripe y la baja se aplica al final del periodo ya empezado. No hace falta llamar.",
      },
    ],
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
          <BrandLink className="inline-flex items-center" imageClassName="h-9 w-auto" onNavigate={() => setOpen(false)} />
          <nav className="hidden items-center gap-4 text-sm font-medium text-slate-600 lg:flex">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className="transition-colors hover:text-[#6366F1]">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="hidden lg:block">
            <AccountLink panel={session === undefined ? undefined : panel} label={session?.role === "CLIENT" ? "Mis citas" : "Mi panel"} />
          </div>
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full border border-slate-200 lg:hidden"
            aria-expanded={open}
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
        {open ? (
          <div className="border-t border-slate-200 px-4 py-3 lg:hidden">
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
              La agenda online que blinda tu tiempo y asegura tus ingresos.
            </h1>
            <h2 className="mt-4 max-w-xl text-base font-normal leading-7 text-slate-600 sm:text-lg">
              Cobra señas automáticas en servicios largos, lleva los horarios de tu equipo y deja de regalar huecos a quien no se presenta. La seña la confirma Stripe. En unos minutos tienes la página lista.
            </h2>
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
                className="inline-flex h-12 items-center justify-center rounded-full bg-[#6366F1] px-6 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition duration-200 hover:bg-[#4F46E5]"
              >
                Crear mi espacio (7 días gratis)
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

        <section id="silla" className="scroll-mt-20 border-t border-slate-200">
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <h2 className="max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">El coste de una silla vacía</h2>
            <p className="mt-3 max-w-2xl leading-7 text-slate-600">
              En tu oficio, si un cliente no aparece, pierdes dinero por partida doble: el material preparado y la cita que rechazaste a otra persona. Kivoo se diseñó para que no vuelvas a trabajar gratis.
            </p>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {pains.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="rounded-2xl border border-slate-200 p-5 transition duration-200 hover:-translate-y-1 hover:shadow-lg">
                    <Icon className="size-5 text-[#6366F1]" />
                    <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{item.text}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section id="equipo" className="scroll-mt-20 border-t border-slate-200 bg-slate-50">
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <h2 className="max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">Varios empleados. Diferentes horarios. Cero solapamientos.</h2>
            <p className="mt-3 max-w-2xl leading-7 text-slate-600">Diseñado para equipos, sin perder el control de la agenda.</p>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {teamPoints.map((item) => {
                const Icon = item.icon;
                return (
                  <article key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-[#6366F1]">
                      <Icon className="size-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{item.text}</p>
                  </article>
                );
              })}
            </div>
            <ol className="mt-8 grid gap-3 sm:grid-cols-3">
              {flow.map((step, index) => (
                <li key={step} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-medium ring-1 ring-slate-200">
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#6366F1] text-xs text-white">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="nichos" className="scroll-mt-20 border-t border-slate-200">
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

        <section id="precios" className="scroll-mt-20 border-t border-slate-200 bg-slate-50">
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Precios</h2>
            <p className="mt-2 max-w-2xl text-slate-600">Tres planes, de menos a más citas. Los tres incluyen 7 días gratis, tu página y las señas confirmadas por Stripe.</p>
            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              {PLANS.map((plan) => {
                const highlighted = plan.key === "pro";
                const items = planPoints[plan.key];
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

        <section id="personalizar" className="scroll-mt-20 border-t border-slate-200">
          <div className="mx-auto w-full max-w-6xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Personaliza la página de tu comercio</h2>
            <p className="mt-3 max-w-xl leading-7 text-slate-600">
              La ficha estándar ya lleva tu nombre, tus colores y tu logo. Si quieres otra estructura, otros textos o un diseño hecho para tu local, envía una solicitud y lo preparamos.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {["Colores, tipografía y cabecera", "Textos y el orden de los servicios", "Fotos y una composición distinta a la ficha estándar"].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-[#6366F1]" />
                  {item}
                </li>
              ))}
            </ul>
            <CustomizationRequest />
          </div>
        </section>

        <section id="preguntas" className="scroll-mt-20 border-t border-slate-200 bg-slate-50">
          <div className="mx-auto w-full max-w-3xl px-4 py-16">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Preguntas frecuentes</h2>
            <div className="mt-10 space-y-10">
              {faqs.map((group) => (
                <div key={group.title}>
                  <h3 className="text-sm font-semibold tracking-wide text-[#4F46E5]">{group.title}</h3>
                  <div className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                    {group.items.map((item) => (
                      <details key={item.q} className="group px-5">
                        <summary className="cursor-pointer list-none py-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
                          <span className="flex items-start justify-between gap-4">
                            {item.q}
                            <span className="mt-0.5 text-lg leading-none text-[#6366F1] group-open:hidden" aria-hidden>+</span>
                            <span className="mt-0.5 hidden text-lg leading-none text-[#6366F1] group-open:inline" aria-hidden>−</span>
                          </span>
                        </summary>
                        <p className="pb-4 text-sm leading-6 text-slate-600">{item.a}</p>
                      </details>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-10 rounded-3xl bg-[#0F172A] px-6 py-8 text-center text-white">
              <p className="text-lg font-semibold">Prueba la agenda con tu local.</p>
              <p className="mt-2 text-sm text-slate-300">7 días gratis. Sin permanencia.</p>
              <Link
                href="/register"
                className="mt-5 inline-flex h-12 items-center justify-center rounded-full bg-[#6366F1] px-6 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition duration-200 hover:bg-[#4F46E5]"
              >
                Probar Kivoo 7 días gratis
              </Link>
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
