import { NextResponse } from "next/server";
import { claimBookingForUser } from "@/server/account";
import { applySessionCookie } from "@/server/auth-cookie";
import { registerClient, sessionFromUser } from "@/server/auth";
import { ApiError, readJson, toErrorResponse } from "@/server/http";
import { getSession } from "@/server/session";
import { signSession } from "@/lib/session-token";
import { clientRegisterSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const current = await getSession();
    if (current?.role === "CLIENT") {
      return NextResponse.json({ redirectTo: "/cuenta" });
    }
    if (current) {
      throw new ApiError(409, "Cierra la sesión del negocio antes de crear una cuenta de cliente", "BUSINESS_SESSION");
    }
    const input = clientRegisterSchema.parse(await readJson(request));
    const user = await registerClient(input);
    const session = sessionFromUser(user);
    const token = await signSession(session);
    let redirectTo = "/cuenta";
    if (input.claimToken) {
      try {
        await claimBookingForUser(user.id, user.email, input.claimToken);
      } catch (error) {
        if (error instanceof ApiError && error.code === "EMAIL_MISMATCH") {
          redirectTo = `/cita/${input.claimToken}`;
        }
      }
    }
    const response = NextResponse.json({ redirectTo }, { status: 201 });
    return applySessionCookie(response, token);
  } catch (error) {
    if (error instanceof Error && error.message === "AUTH_SECRET") {
      return toErrorResponse(new ApiError(500, "La sesión no está configurada", "AUTH_CONFIG"));
    }
    return toErrorResponse(error);
  }
}
