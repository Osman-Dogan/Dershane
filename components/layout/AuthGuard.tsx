"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getSession } from "@/lib/session";
import { gunlukYedegiKontrolEt } from "@/lib/yedekleme";

// Panel sayfalarını oturumsuz erişime kapatır. getSession() RBAC öncesi
// (geçersiz rollü) çerezleri zaten null döndürür; burada çerez kalıntısını da
// temizleyip login'e yönlendiririz. Oturum doğrulanana dek hiçbir şey render
// edilmez ki korunan arayüz bir an bile görünmesin.
export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      clearSession();
      router.replace("/login");
      return;
    }
    setReady(true);
    gunlukYedegiKontrolEt();
  }, [router]);

  if (!ready) return null;
  return <>{children}</>;
}
