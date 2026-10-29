import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session-token";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (pathname === "/explorar" && session?.role === "CLIENT") {
    return NextResponse.redirect(new URL("/cuenta", request.url));
  }

  if (pathname.startsWith("/super-admin")) {
    if (!session) return redirectToLogin(request, pathname);
    if (session.role !== "SUPER_ADMIN") return redirectForbidden(request);
    return NextResponse.next();
  }

  if (pathname === "/cuenta" || pathname.startsWith("/cuenta/")) {
    if (pathname === "/cuenta/alta" || pathname.startsWith("/cuenta/alta/")) return NextResponse.next();
    if (!session) return redirectToLogin(request, pathname);
    if (session.role !== "CLIENT") {
      const target =
        session.role === "SUPER_ADMIN"
          ? "/super-admin"
          : session.slug
            ? `/dashboard/${session.slug}`
            : "/login";
      return NextResponse.redirect(new URL(target, request.url));
    }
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
  login.searchParams.set("entrada", pathname.startsWith("/cuenta") || pathname.startsWith("/cita") ? "cliente" : "empresa");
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
  matcher: ["/dashboard/:path*", "/super-admin/:path*", "/cuenta", "/cuenta/:path*", "/explorar"],
};
