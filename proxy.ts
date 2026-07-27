import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Bu middleware, eşleşen HER istekte (sayfa geçişleri dahil) çalışır ve her
// seferinde iki sıralı ağ isteği yapıyordu: auth.getUser() (JWT'yi Supabase
// Auth'a karşı doğrular — GÜVENLİK İÇİN KORUNMALI, getSession()'a
// düşürülmemeli) ve ardından profiles.role sorgusu. Bu ikinci sorgu, sayfa
// geçişlerinin "inanılmaz yavaş" hissettirmesinin doğrudan sebebiydi (dev
// sunucusu loglarında proxy.ts tek başına 170-700ms tutuyordu). Rol nadiren
// değiştiği için kısa süreli (30sn) bellek-içi önbelleğe alınır — getUser()
// doğrulaması her istekte hâlâ gerçekten yapılır, sadece rol sorgusu atlanır.
const ROLE_CACHE_TTL_MS = 30000;
const roleCache = new Map<string, { role: string | null; expiresAt: number }>();

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // "/" is the public marketing site — accessible to everyone regardless of session.
  if (pathname === "/") {
    return NextResponse.next();
  }

  // API route'lar kendi yetki kontrolünü kendi içinde yapıyor (bkz.
  // requireSuperAdmin/requireYoneticiOrAdmin route handler'larda) — bu
  // sayfa-navigasyonu yönlendirme mantığı fetch/JSON isteklerine uygulanırsa
  // (ör. süper admin bir API'yi çağırdığında role==="admin" && !pathname.
  // startsWith("/admin") koşulu tetiklenip isteği /admin'e yönlendiriyordu,
  // API her zaman HTML döndürüyordu) her API çağrısını bozar.
  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  // PWA dosyaları (manifest, service worker, ikonlar) tarayıcı tarafından
  // oturum olmadan da (ör. "/" marketing sayfasında henüz giriş yapmamış bir
  // ziyaretçide) otomatik çekilir — bunlar da /login'e yönlendirilirse
  // manifest/ikon geçersiz (HTML) döner ve PWA kurulabilirliği bozulur.
  if (
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/icon" ||
    pathname === "/apple-icon" ||
    pathname.startsWith("/pwa/")
  ) {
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
    const cached = roleCache.get(user.id);
    if (cached && cached.expiresAt > Date.now()) {
      role = cached.role;
    } else {
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
      role = profile?.role === "super_admin" ? "admin" : profile?.role ?? null;
      // Personel profili yoksa öğrenci hesabı olabilir (bkz. 0016 migration) —
      // bu ek sorgu sadece staff olmayan girişlerde çalışır, öğretmen/yönetici
      // login'lerinde hiç tetiklenmez (yukarıdaki profile lookup zaten döner).
      if (!role) {
        const { data: student } = await supabase.from("students").select("id").eq("auth_user_id", user.id).single();
        if (student) role = "ogrenci";
      }
      roleCache.set(user.id, { role, expiresAt: Date.now() + ROLE_CACHE_TTL_MS });
    }
  }

  if (pathname === "/login") {
    if (role === "admin") return NextResponse.redirect(new URL("/admin", request.url));
    if (role === "ogrenci") return NextResponse.redirect(new URL("/ogrenci-panel", request.url));
    if (role) return NextResponse.redirect(new URL("/panel", request.url));
    return response;
  }

  if (!role) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname.startsWith("/admin") && role !== "admin") {
    return NextResponse.redirect(new URL(role === "ogrenci" ? "/ogrenci-panel" : "/panel", request.url));
  }

  if (pathname.startsWith("/ogrenci-panel") && role !== "ogrenci") {
    return NextResponse.redirect(new URL(role === "admin" ? "/admin" : "/panel", request.url));
  }

  if (!pathname.startsWith("/admin") && !pathname.startsWith("/ogrenci-panel") && (role === "admin" || role === "ogrenci")) {
    return NextResponse.redirect(new URL(role === "admin" ? "/admin" : "/ogrenci-panel", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
