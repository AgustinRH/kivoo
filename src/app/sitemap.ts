import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";
import { listIndexableTenants } from "@/server/public-site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = appUrl().origin;
  const tenants = await listIndexableTenants();
  const pages: MetadataRoute.Sitemap = [
    { url: origin, changeFrequency: "weekly", priority: 1 },
    { url: `${origin}/aviso-legal`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${origin}/privacidad`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${origin}/cookies`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${origin}/condiciones`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${origin}/encargado`, changeFrequency: "yearly", priority: 0.2 },
  ];
  for (const tenant of tenants) {
    pages.push({
      url: `${origin}/${tenant.slug}`,
      lastModified: tenant.updatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }
  return pages;
}
