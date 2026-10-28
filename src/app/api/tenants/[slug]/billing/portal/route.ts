import { NextResponse } from "next/server";
import { z } from "zod";
import { createBillingPortal } from "@/server/billing";
import { readJson, toErrorResponse } from "@/server/http";
import { requireTenantAdmin } from "@/server/tenants";

type Params = { params: Promise<{ slug: string }> };

const bodySchema = z.object({
  returnTo: z.string().max(200).nullable().optional(),
});

export async function POST(request: Request, { params }: Params) {
  try {
    const { slug } = await params;
    const tenant = await requireTenantAdmin(slug, request);
    const body = bodySchema.parse(await readJson(request));
    const url = await createBillingPortal(tenant, body.returnTo ?? null);
    return NextResponse.json({ url });
  } catch (error) {
    return toErrorResponse(error);
  }
}
