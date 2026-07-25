import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

const COOKIE_NAME = "dershane_session";

interface LegacyCookieSession {
  role?: string;
}

function readLegacySession(request: NextRequest): LegacyCookieSession | null {
  const raw = request.cookies.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(decodeURIComponent(raw)) as LegacyCookieSession;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // "/" is the public marketing site — accessible to everyone regardless of session.
  if (pathname === "/") {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let role: string | null = null;
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    role = profile?.role === "super_admin" ? "admin" : profile?.role ?? null;
  } else {
    // Legacy çerez (öğretmen/rehber/yönetici, Aşama 3'e kadar) istemci tarafından
    // hazırlandığı için sahtelenebilir — bu yüzden "admin" rolü buradan ASLA
    // kabul edilmez, sadece doğrulanmış Supabase profili üzerinden gelebilir.
    const legacy = readLegacySession(request);
    role = legacy?.role && legacy.role !== "admin" ? legacy.role : null;
  }

  if (pathname === "/login") {
    if (role === "admin") return NextResponse.redirect(new URL("/admin", request.url));
    if (role) return NextResponse.redirect(new URL("/panel", request.url));
    return response;
  }

  if (!role) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname.startsWith("/admin") && role !== "admin") {
    return NextResponse.redirect(new URL("/panel", request.url));
  }

  if (!pathname.startsWith("/admin") && role === "admin") {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
