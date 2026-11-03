import type { z } from "zod";
import { pageCustomizationSchema } from "@/lib/validators";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";

type PageCustomizationInput = z.infer<typeof pageCustomizationSchema>;

export async function createPageCustomization(input: PageCustomizationInput): Promise<void> {
  if (input.website?.trim()) return;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await db(() =>
    prisma.pageCustomization.count({
      where: { email: input.email, createdAt: { gte: since } },
    }),
  );
  if (recent >= 3) {
    throw new ApiError(429, "Ya hemos recibido varias solicitudes de este email. Espera un día para enviar otra.", "RATE_LIMIT");
  }
  await db(() =>
    prisma.pageCustomization.create({
      data: {
        businessName: input.businessName,
        contactName: input.contactName,
        email: input.email,
        phone: input.phone ?? null,
        pageAddress: input.pageAddress ?? null,
        message: input.message,
      },
    }),
  );
}
