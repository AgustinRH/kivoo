import { NextResponse } from "next/server";
import { applySessionCookie } from "@/server/auth-cookie";
import { authenticate, redirectForSession, sessionFromUser } from "@/server/auth";
import { ApiError, readJson, toErrorResponse } from "@/server/http";
import { signSession } from "@/lib/session-token";
import { loginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const input = loginSchema.parse(await readJson(request));
    const user = await authenticate(input);
    const session = sessionFromUser(user);
    if (input.entrada === "cliente" && session.role !== "CLIENT") {
      throw new ApiError(403, "Esta entrada es solo para clientes. Si tienes un negocio, entra desde la página de empresa.", "WRONG_DOOR");
    }
    if (input.entrada === "empresa" && session.role === "CLIENT") {
      throw new ApiError(403, "Esta entrada es solo para el negocio. Para reservar, entra como cliente.", "WRONG_DOOR");
    }
    const token = await signSession(session);
    const response = NextResponse.json({ redirectTo: redirectForSession(session, input.next) });
    return applySessionCookie(response, token);
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_SECRET") {
      return toErrorResponse(new ApiError(500, "La sesión no está configurada", "AUTH_CONFIG"));
    }
    return toErrorResponse(error);
  }
}
