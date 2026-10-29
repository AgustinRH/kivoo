import { NextResponse } from "next/server";
import { z } from "zod";
import { listFavoriteVenues, toggleFavorite } from "@/server/account";
import { ApiError, toErrorResponse } from "@/server/http";
import { getSession } from "@/server/session";

const bodySchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Ese local no existe")
    .max(48),
});

async function clientId() {
  const session = await getSession();
  if (!session || session.role !== "CLIENT") {
    throw new ApiError(401, "Entra con tu cuenta de cliente", "UNAUTHORIZED");
  }
  return session.sub;
}

export async function GET() {
  try {
    const userId = await clientId();
    return NextResponse.json({ venues: await listFavoriteVenues(userId) });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await clientId();
    const body = bodySchema.parse(await request.json());
    return NextResponse.json(await toggleFavorite(body.slug));
  } catch (error) {
    return toErrorResponse(error);
  }
}
