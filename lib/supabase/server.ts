import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Route Handler'larda (app/api/**) çağıranın kimliğini/oturumunu doğrulamak
// için kullanılır — RLS ile aynı yetkilerle çalışır (service-role DEĞİL).
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Component'ten çağrılırsa cookie set edilemez; proxy.ts zaten yeniliyor.
          }
        },
      },
    }
  );
}
