import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";

export default function robots(): MetadataRoute.Robots {
  const origin = appUrl().origin;
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/super-admin", "/api/", "/login", "/register", "/success", "/cita/", "/espacios", "/*/book/"],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
