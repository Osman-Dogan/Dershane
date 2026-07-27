"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getSession, initSupabaseSession, subscribeSupabaseAuthChanges } from "@/lib/session";

// components/layout/AuthGuard.tsx ile aynı desen — tek fark, burada sadece
// role==="ogrenci" oturumuna izin verilmesi (staff/admin buraya proxy.ts'te
// zaten yönlendirilmiyor, ama doğrudan URL denemesine karşı ikinci bir katman).
export default function StudentAuthGuard({ children }: { children: React.ReactNode }) {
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
      if (session.role !== "ogrenci") {
        router.replace(session.role === "admin" ? "/admin" : "/panel");
        return;
      }
      setReady(true);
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
