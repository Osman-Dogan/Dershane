"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clearSession, getSession, initSupabaseSession, subscribeSupabaseAuthChanges } from "@/lib/session";
import { getClasses, getStudents, getAllExams } from "@/lib/data";
import { getLessonHours } from "@/lib/lesson-hours";
import SplashScreen from "@/components/ui/SplashScreen";

// Panel sayfalarını oturumsuz erişime kapatır. Oturum durumu Supabase Auth
// üzerinden initSupabaseSession() ile çözülür. Oturum doğrulanana dek hiçbir
// şey render edilmez ki korunan arayüz bir an bile görünmesin.
//
// AuthGuard, (panel) route group'unun layout'unu sarıyor — Next.js layout'ları
// sayfa içi (Link/router.push) geçişlerde yeniden mount OLMAZ, sadece "children"
// değişir. Yani bu effect'in tamamı sadece "soğuk" bir yüklemede (F5, ilk giriş,
// doğrudan URL'e gitme) bir kez çalışır — panel içi normal gezinmede tekrar
// tetiklenmez. Bu yüzden splash + toplu prefetch'i burada, tek seferlik bir
// maliyet olarak yapmak güvenli: en sık kullanılan liste verileri (sınıflar,
// öğrenciler, denemeler, ders saatleri) bu sırada lib/data.ts + lib/lesson-hours.ts
// içindeki TTL önbelleğe önceden ısıtılır, panel sayfaları ilk render'da bunları
// ağ beklemeden bulur.
export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [splashVisible, setSplashVisible] = useState(false);
  const [splashFadingOut, setSplashFadingOut] = useState(false);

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
      if (session.schoolId) {
        setSplashVisible(true);
        await Promise.all([getClasses(), getStudents(), getAllExams(), getLessonHours()]).catch(() => {});
        if (!active) return;
      }
      setReady(true);
      // Fade-out geçişi bittikten sonra splash'ı DOM'dan tamamen kaldır.
      setSplashFadingOut(true);
      setTimeout(() => {
        if (active) setSplashVisible(false);
      }, 400);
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

  return (
    <>
      {splashVisible && <SplashScreen fadeOut={splashFadingOut} />}
      {ready && children}
    </>
  );
}
