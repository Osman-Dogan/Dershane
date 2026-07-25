"use client";

import { useEffect, useState } from "react";
import { getSession, type Session } from "./session";
import {
  canEdit,
  getAccess,
  getScopedClassIds,
  getScopedStudentIds,
  type AccessLevel,
  type FeatureKey,
} from "./permissions";
import { TEACHERS_EVENT } from "./teachers";
import { DERS_PROGRAMI_EVENT } from "./ders-programi";
import { ROSTER_EVENT } from "./data";

export interface PageAccess {
  ready: boolean;
  session: Session | null;
  userId: number | null;
  level: AccessLevel;
  isOwn: boolean; // level === "own" → veriler kapsamla filtrelenmeli
  editable: boolean; // own veya full → düzenleme kontrolleri gösterilebilir
  scopedClassIds: number[]; // own değilken tüm sınıflar anlamına gelir (boş bırakılmaz, sayfa isOwn'a bakar)
  scopedStudentIds: Set<number>;
}

// Sayfaların yetki + kapsam bilgisini tek yerden aldığı hook. Kullanım deseni:
//   const acc = usePageAccess("odevler");
//   if (!acc.ready) return null;
//   if (acc.level === "none") return <AccessDenied />;
export function usePageAccess(feature: FeatureKey): PageAccess {
  const [state, setState] = useState<PageAccess>({
    ready: false,
    session: null,
    userId: null,
    level: "none",
    isOwn: false,
    editable: false,
    scopedClassIds: [],
    scopedStudentIds: new Set(),
  });

  useEffect(() => {
    function compute() {
      const session = getSession();
      const level = getAccess(session, feature);
      const userId = session?.userId ?? null;
      const isOwn = level === "own";
      setState({
        ready: true,
        session,
        userId,
        level,
        isOwn,
        editable: canEdit(level),
        scopedClassIds: isOwn && userId !== null ? getScopedClassIds(userId) : [],
        scopedStudentIds: isOwn && userId !== null ? getScopedStudentIds(userId) : new Set(),
      });
    }
    compute();
    // Rol/override/sınıf ataması veya ders programı değişince kapsam canlı güncellensin.
    window.addEventListener(TEACHERS_EVENT, compute);
    window.addEventListener(DERS_PROGRAMI_EVENT, compute);
    window.addEventListener(ROSTER_EVENT, compute);
    return () => {
      window.removeEventListener(TEACHERS_EVENT, compute);
      window.removeEventListener(DERS_PROGRAMI_EVENT, compute);
      window.removeEventListener(ROSTER_EVENT, compute);
    };
  }, [feature]);

  return state;
}
