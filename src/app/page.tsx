import type { Metadata } from "next";
import { LandingPage } from "@/components/landing-page";

export const metadata: Metadata = {
  title: "Kivoo",
  description:
    "Agenda online para estética, barberías, tatuaje, fotografía, entreno y detailing. Seña en citas largas y reservas gratis en las rápidas, confirmadas por Stripe.",
  alternates: { canonical: "/" },
  openGraph: { url: "/" },
};

export default function HomePage() {
  return <LandingPage />;
}
