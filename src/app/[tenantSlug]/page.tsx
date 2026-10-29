import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { TenantHome } from "@/components/tenant-home";
import { tenantJsonLd, tenantMetadata } from "@/lib/seo";
import { loadPublicSite } from "@/server/public-site";

type PageProps = { params: Promise<{ tenantSlug: string }> };

export const instant = false;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { tenantSlug } = await params;
  const site = await loadPublicSite(tenantSlug);
  if (!site) return { title: "Página no encontrada", robots: { index: false, follow: false } };
  return tenantMetadata(site);
}

export default async function TenantPage({ params }: PageProps) {
  const { tenantSlug } = await params;
  const site = await loadPublicSite(tenantSlug);
  if (!site) notFound();
  return (
    <>
      <JsonLd data={tenantJsonLd(site)} />
      <TenantHome tenant={site.tenant} services={site.services} hours={site.hours} rating={site.rating} />
    </>
  );
}
