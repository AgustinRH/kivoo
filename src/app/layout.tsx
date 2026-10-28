import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { appUrl } from "@/lib/app-url";
import "./globals.css";

const sans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const mono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: appUrl(),
  title: "Kivoo",
  description: "Kivoo, reservas multi-tenant con anticipos confirmados por Stripe.",
  openGraph: {
    siteName: "Kivoo",
    type: "website",
    locale: "es_ES",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${sans.variable} ${mono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Suspense fallback={null}>
          <SiteHeader />
        </Suspense>
        <div className="flex-1">{children}</div>
      </body>
    </html>
  );
}
