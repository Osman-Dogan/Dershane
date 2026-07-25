"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getSession, initSupabaseSession, subscribeSupabaseAuthChanges } from "@/lib/session";
import { gunlukYedegiKontrolEt } from "@/lib/yedekleme";

// Panel sayfalarını oturumsuz erişime kapatır. Supabase Auth durumu (yönetici/
// super_admin) initSupabaseSession() ile çözülür; yoksa legacy çerez (öğretmen/
// rehber, Aşama 3'e kadar) kontrol edilir. Oturum doğrulanana dek hiçbir şey
// render edilmez ki korunan arayüz bir an bile görünmesin.
export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function check() {
      await initSupabaseSession();
      if (!active) return;
      const session = getSession();
      if (!session) {
        clearSession();
        router.replace("/login");
        return;
      }
      setReady(true);
      gunlukYedegiKontrolEt();
    }
    check();

    const unsubscribe = subscribeSupabaseAuthChanges(() => {
      if (!active) return;
      if (!getSession()) router.replace("/login");
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [router]);

  if (!ready) return null;
  return <>{children}</>;
}
