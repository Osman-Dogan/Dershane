import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "dershane_session";

interface CookieSession {
  role?: string;
}

function readSession(request: NextRequest): CookieSession | null {
  const raw = request.cookies.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw)) as CookieSession;
  } catch {
    return null;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = readSession(request);

  // "/" is the public marketing site — accessible to everyone regardless of session.
  if (pathname === "/") {
    return NextResponse.next();
  }

  if (pathname === "/login") {
    if (session?.role === "admin") return NextResponse.redirect(new URL("/admin", request.url));
    if (session?.role === "teacher") return NextResponse.redirect(new URL("/panel", request.url));
    return NextResponse.next();
  }

  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname.startsWith("/admin") && session.role !== "admin") {
    return NextResponse.redirect(new URL("/panel", request.url));
  }

  if (!pathname.startsWith("/admin") && session.role === "admin") {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
