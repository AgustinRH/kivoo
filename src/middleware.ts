import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (pathname.startsWith("/super-admin")) {
    if (!session) return redirectToLogin(request, pathname);
    if (session.role !== "SUPER_ADMIN") return redirectForbidden(request);
    return NextResponse.next();
  }

  if (pathname.startsWith("/dashboard")) {
    if (!session) return redirectToLogin(request, pathname);
    if (session.role !== "SUPER_ADMIN" && session.role !== "TENANT_OWNER") {
      return redirectForbidden(request);
    }
    if (session.role === "TENANT_OWNER") {
      const slug = pathname.split("/")[2] ?? "";
      if (!session.slug || slug !== session.slug) {
        const target = session.slug ? new URL(`/dashboard/${session.slug}`, request.url) : new URL("/login", request.url);
        return NextResponse.redirect(target);
      }
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

function redirectToLogin(request: NextRequest, pathname: string) {
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname);
  const response = NextResponse.redirect(login);
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

function redirectForbidden(request: NextRequest) {
  const login = new URL("/login", request.url);
  login.searchParams.set("error", "forbidden");
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/dashboard/:path*", "/super-admin/:path*"],
};
