import type { Metadata } from "next";
import { RegisterForm } from "@/components/register-form";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Registrar negocio",
  robots: PRIVATE_ROBOTS,
};

export default function RegisterPage() {
  return <RegisterForm />;
}
