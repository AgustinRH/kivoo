import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/logout-button";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Administración",
  robots: PRIVATE_ROBOTS,
};

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  return (
    <div>
      <div className="border-b bg-card">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-end px-4">
          <LogoutButton />
        </div>
      </div>
      {children}
    </div>
  );
}
