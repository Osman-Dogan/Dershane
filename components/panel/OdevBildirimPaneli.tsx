"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckSquare } from "lucide-react";
import { getSession } from "@/lib/session";
import { formatDate, ROSTER_EVENT } from "@/lib/data";
import { getHomeworks, HOMEWORK_EVENT } from "@/lib/homeworks";
import { getTeachers, TEACHERS_EVENT } from "@/lib/teachers";
import { isOwnRecord } from "@/lib/permissions";
import type { Homework } from "@/lib/types";

function bugunTarihi(): string {
  return new Date().toISOString().split("T")[0];
}

// Ders/etüt panellerindeki gibi anlık bir pop-up DEĞİL — süresi geçmiş ama
// tüm öğrencileri tamamlandı/tamamlanmadı olarak işaretlenmemiş ödevler için
// kalıcı, sessiz bir hatırlatma listesi (kullanıcı isteği: "ders saati
// geldiğinde çıkan pop up gibi değil").
export default function OdevBildirimPaneli() {
  const session = getSession();
  const teacherId =
    session && session.role !== "admin" && session.role !== "ogrenci" ? session.userId ?? null : null;

  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [myBranch, setMyBranch] = useState("");

  const refresh = useCallback(async () => {
    if (teacherId === null) return;
    const [hw, teachers] = await Promise.all([getHomeworks(), getTeachers()]);
    setHomeworks(hw);
    setMyBranch(teachers.find((t) => t.id === teacherId)?.branch ?? "");
  }, [teacherId]);

  useEffect(() => {
    if (teacherId === null) return;
    refresh();
    window.addEventListener(HOMEWORK_EVENT, refresh);
    window.addEventListener(TEACHERS_EVENT, refresh);
    window.addEventListener(ROSTER_EVENT, refresh);
    return () => {
      window.removeEventListener(HOMEWORK_EVENT, refresh);
      window.removeEventListener(TEACHERS_EVENT, refresh);
      window.removeEventListener(ROSTER_EVENT, refresh);
    };
  }, [teacherId, refresh]);

  // Süresi geçmiş, kendi ödevi (ya da branşıyla eşleşen eski kayıt) ve en az
  // bir öğrenci hâlâ "tamamlanmadı" işaretli olan ödevler.
  const pending = useMemo(() => {
    if (teacherId === null) return [];
    const today = bugunTarihi();
    return homeworks.filter((hw) => {
      if (hw.dueDate >= today) return false;
      if (!isOwnRecord(teacherId, hw.createdBy, hw.lesson === myBranch)) return false;
      return Object.values(hw.progress).some((done) => !done);
    });
  }, [homeworks, teacherId, myBranch]);

  if (teacherId === null || pending.length === 0) return null;

  return (
    <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <CheckSquare className="w-[18px] h-[18px] text-teal" />
        <h2 className="text-sm font-semibold text-primary">Ödev Takibi</h2>
      </div>
      <p className="text-xs text-secondary">
        Son teslim tarihi geçmiş, tamamlanma durumu tam girilmemiş <strong className="text-primary">{pending.length}</strong> ödev:
      </p>
      <div className="space-y-1.5 text-xs">
        {pending.map((hw) => (
          <Link
            key={hw.id}
            href={`/odevler?q=${encodeURIComponent(hw.title)}`}
            className="flex items-center justify-between px-3.5 py-2.5 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition-colors rounded-xl"
          >
            <span className="font-medium text-primary">{hw.title} <span className="text-secondary font-normal">— {hw.class}</span></span>
            <span className="text-secondary">Son: {formatDate(hw.dueDate)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
