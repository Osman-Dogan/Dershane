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

export interface PageAccess {
  ready: boolean;
  session: Session | null;
  userId: string | null;
  level: AccessLevel;
  isOwn: boolean; // level === "own" → veriler kapsamla filtrelenmeli
  editable: boolean; // own veya full → düzenleme kontrolleri gösterilebilir
  scopedClassIds: string[]; // own değilken tüm sınıflar anlamına gelir (boş bırakılmaz, sayfa isOwn'a bakar)
  scopedStudentIds: Set<string>;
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
    let active = true;
    async function compute() {
      const session = getSession();
      const level = await getAccess(feature);
      if (!active) return;
      const userId = session?.userId ?? null;
      const isOwn = level === "own";
      const [scopedClassIds, scopedStudentIds] = isOwn
        ? await Promise.all([getScopedClassIds(), getScopedStudentIds()])
        : [[], new Set<string>()];
      if (!active) return;
      setState({
        ready: true,
        session,
        userId,
        level,
        isOwn,
        editable: canEdit(level),
        scopedClassIds,
        scopedStudentIds,
      });
    }
    compute();
    return () => {
      active = false;
    };
  }, [feature]);

  return state;
}
