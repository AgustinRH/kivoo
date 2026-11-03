import type { Metadata } from "next";
import { appUrl } from "@/lib/app-url";
import { NICHE_LABEL } from "@/lib/format";
import type { NicheName } from "@/lib/types";
import type { PublicSite } from "@/server/public-site";

const SCHEMA_DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const PLACE_TYPE: Record<NicheName, string> = {
  AESTHETICS: "BeautySalon",
  BARBER: "HairSalon",
  TATTOO: "HealthAndBeautyBusiness",
  PHOTO: "ProfessionalService",
  TRAINING: "SportsActivityLocation",
  DETAILING: "AutomotiveBusiness",
  PET: "LocalBusiness",
  EDUCATION: "LocalBusiness",
  SALON: "HairSalon",
};

export const PRIVATE_ROBOTS: Metadata["robots"] = { index: false, follow: false };

export const SITE_DESCRIPTION =
  "La agenda online que blinda tu tiempo y asegura tus ingresos. Seña en servicios largos, reserva gratis en las citas rápidas y horarios por persona.";

export const SITE_TITLE = "Kivoo · Agenda online con seña para citas";

export function tenantDescription(site: PublicSite): string {
  const trade = NICHE_LABEL[site.tenant.niche].toLowerCase();
  const names = site.services.slice(0, 3).map((service) => service.name).join(", ");
  const services = names ? ` Servicios: ${names}.` : "";
  const text = `Reserva cita en ${site.tenant.name}, ${trade}.${services} Horario de Madrid.`;
  return text.length > 160 ? `${text.slice(0, 157)}…` : text;
}

export function tenantMetadata(site: PublicSite): Metadata {
  const description = tenantDescription(site);
  const title = `${site.tenant.name} · ${NICHE_LABEL[site.tenant.niche]}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/${site.tenant.slug}` },
    openGraph: {
      title,
      description,
      url: `/${site.tenant.slug}`,
      type: "website",
      ...(site.tenant.logoUrl ? { images: [{ url: site.tenant.logoUrl, alt: site.tenant.name }] } : {}),
    },
  };
}

export function tenantJsonLd(site: PublicSite): Record<string, unknown> {
  const origin = appUrl().origin;
  const url = `${origin}/${site.tenant.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": PLACE_TYPE[site.tenant.niche],
    name: site.tenant.name,
    address: site.tenant.address ?? undefined,
    description: tenantDescription(site),
    url,
    image: site.tenant.logoUrl ?? undefined,
    currenciesAccepted: "EUR",
    inLanguage: "es-ES",
    openingHoursSpecification: site.hours.map((hour) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${SCHEMA_DAY[hour.dayOfWeek]}`,
      opens: hour.startTime,
      closes: hour.endTime,
    })),
    makesOffer: site.services.slice(0, 12).map((service) => ({
      "@type": "Offer",
      name: service.name,
      description: service.description ?? undefined,
      price: (service.priceCents / 100).toFixed(2),
      priceCurrency: service.currency.toUpperCase(),
      url: `${url}/book/${service.id}`,
      availability: "https://schema.org/InStock",
    })),
  };
}

export function siteJsonLd(): Record<string, unknown> {
  const origin = appUrl().origin;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: origin,
        name: "Kivoo",
        description: SITE_DESCRIPTION,
        inLanguage: "es-ES",
      },
      {
        "@type": "SoftwareApplication",
        name: "Kivoo",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: origin,
        description: SITE_DESCRIPTION,
        offers: [
          { "@type": "Offer", name: "Esencial", price: "9.00", priceCurrency: "EUR" },
          { "@type": "Offer", name: "Pro", price: "19.00", priceCurrency: "EUR" },
          { "@type": "Offer", name: "Estudio", price: "39.00", priceCurrency: "EUR" },
        ],
      },
    ],
  };
}
