import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { LandingPage } from "@/components/landing-page";
import { SITE_DESCRIPTION, SITE_TITLE, siteJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: SITE_TITLE, description: SITE_DESCRIPTION, url: "/" },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={siteJsonLd()} />
      <LandingPage />
    </>
  );
}
