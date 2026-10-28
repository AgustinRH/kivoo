import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Administración",
  robots: PRIVATE_ROBOTS,
};

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  return children;
}
