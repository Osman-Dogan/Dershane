"use client";

import { useCallback, useEffect, useState } from "react";
import { Clock, Play, Save } from "lucide-react";
import Modal from "@/components/ui/Modal";
import Toast from "@/components/ui/Toast";
import { getSession } from "@/lib/session";
import { getStudents, ROSTER_EVENT } from "@/lib/data";
import type { Student } from "@/lib/types";
import {
  ogretmeninBugunkuDersleri,
  ogretmeninSuAnkiDersleri,
  popupBugunKapat,
  popupBugunKapatildiMi,
  type AktifDers,
} from "@/lib/ders-eslesme";
import { addDersOturumu, DERS_OTURUMU_EVENT, oturumVarMi } from "@/lib/ders-oturumlari";
import { addDevamsizlikKayitlari } from "@/lib/devamsizlik";
import { DERS_PROGRAMI_EVENT } from "@/lib/ders-programi";

export default function DersBaslangicPaneli() {
  const session = getSession();
  const isBireyselKoc = session?.accountType === "bireysel_kocluk";
  // Rehber öğretmen de kendisine atanan derslerde diğer öğretmenler gibi
  // ders başlatıp devamsızlık girebilmeli (bkz. lib/permissions.ts
  // ROLE_DEFAULTS.rehber.dersProgrami = "full"). Bireysel koç hesabında
  // hesap sahibi rolü "yonetici" ama dersleri bizzat kendisi veriyor — bu
  // yüzden accountType koçluk olduğunda yönetici de bu panele dahil edilir.
  const teacherId =
    session?.role === "ogretmen" || session?.role === "rehber" || (session?.role === "yonetici" && isBireyselKoc)
      ? session.userId ?? null
      : null;

  const [bugunkuDersler, setBugunkuDersler] = useState<AktifDers[]>([]);
  const [pendingDersler, setPendingDersler] = useState<AktifDers[]>([]);
  const [popupDers, setPopupDers] = useState<AktifDers | null>(null);
  const [classStudents, setClassStudents] = useState<Student[]>([]);
  const [absentIds, setAbsentIds] = useState<Set<string>>(new Set());
  const [topic, setTopic] = useState("");
  const [toast, setToast] = useState("");

  const refresh = useCallback(async () => {
    if (teacherId === null) return;
    const bugun = await ogretmeninBugunkuDersleri(teacherId);
    setBugunkuDersler(bugun);
    const pendingFlags = await Promise.all(bugun.map((d) => oturumVarMi(d.slot.id, d.date)));
    setPendingDersler(bugun.filter((_, i) => !pendingFlags[i]));
  }, [teacherId]);

  useEffect(() => {
    if (teacherId === null) return;
    refresh();
    window.addEventListener(DERS_PROGRAMI_EVENT, refresh);
    window.addEventListener(DERS_OTURUMU_EVENT, refresh);
    window.addEventListener(ROSTER_EVENT, refresh);
    const interval = setInterval(refresh, 60000);
    return () => {
      window.removeEventListener(DERS_PROGRAMI_EVENT, refresh);
      window.removeEventListener(DERS_OTURUMU_EVENT, refresh);
      window.removeEventListener(ROSTER_EVENT, refresh);
      clearInterval(interval);
    };
  }, [teacherId, refresh]);

  // Otomatik kontrol: şu an devam eden, henüz kaydı girilmemiş ve bugün
  // "Kapat" ile bastırılmamış bir ders varsa pop-up'ı kendiliğinden aç.
  useEffect(() => {
    if (teacherId === null || popupDers !== null) return;
    async function otomatikKontrol() {
      if (teacherId === null) return;
      const suAnki = await ogretmeninSuAnkiDersleri(teacherId).then((list) =>
        list.filter((d) => !popupBugunKapatildiMi(teacherId, d.slot.id))
      );
      const varMiFlags = await Promise.all(suAnki.map((d) => oturumVarMi(d.slot.id, d.date)));
      const ilkEksik = suAnki.find((_, i) => !varMiFlags[i]);
      if (ilkEksik) openPopupFor(ilkEksik);
    }
    otomatikKontrol();
    const interval = setInterval(otomatikKontrol, 60000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId, popupDers, bugunkuDersler]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  function openPopupFor(ders: AktifDers) {
    setPopupDers(ders);
    getStudents().then((all) => setClassStudents(all.filter((s) => s.classId === ders.slot.classId)));
    setAbsentIds(new Set());
    setTopic("");
  }

  async function manuelDersBaslat() {
    if (teacherId === null) return;
    const ders = (await ogretmeninSuAnkiDersleri(teacherId))[0];
    if (!ders) {
      showToast("Şu an eşleşen bir dersiniz bulunamadı.");
      return;
    }
    if (await oturumVarMi(ders.slot.id, ders.date)) {
      showToast("Bu ders için kayıt zaten girilmiş.");
      return;
    }
    openPopupFor(ders);
  }

  function closePopup() {
    if (popupDers && teacherId !== null) {
      popupBugunKapat(teacherId, popupDers.slot.id);
    }
    setPopupDers(null);
  }

  function toggleAbsent(studentId: string) {
    setAbsentIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  async function kaydet() {
    if (!popupDers || teacherId === null) return;
    const oturum = await addDersOturumu({
      slotId: popupDers.slot.id,
      date: popupDers.date,
      classId: popupDers.slot.classId,
      lesson: popupDers.slot.name,
      teacherId,
      teacherName: session?.name ?? "Öğretmen",
      topic: topic.trim() || undefined,
    });
    const devamsizlar = classStudents.filter((s) => absentIds.has(s.id));
    await addDevamsizlikKayitlari(
      devamsizlar.map((s) => ({
        oturumId: oturum.id,
        slotId: popupDers.slot.id,
        date: popupDers.date,
        classId: popupDers.slot.classId,
        lesson: popupDers.slot.name,
        studentId: s.id,
        studentName: s.name,
        teacherId,
        teacherName: session?.name ?? "Öğretmen",
      }))
    );
    showToast(
      devamsizlar.length > 0
        ? `Kaydedildi — ${devamsizlar.length} öğrenci devamsız.`
        : "Kaydedildi — tüm öğrenciler mevcut."
    );
    setPopupDers(null);
  }

  if (teacherId === null) return null;

  return (
    <>
      <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-[18px] h-[18px] text-teal" />
            <h2 className="text-sm font-semibold text-primary">Bugünkü Derslerim</h2>
          </div>
          <button
            onClick={manuelDersBaslat}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-olive text-white font-semibold hover:bg-opacity-90 text-xs rounded-full transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Derse Başla</span>
          </button>
        </div>

        {bugunkuDersler.length === 0 && (
          <p className="text-xs text-stone italic">Bugün ders programınızda bir ders bulunmuyor.</p>
        )}
        {bugunkuDersler.length > 0 && pendingDersler.length === 0 && (
          <p className="text-xs text-olive font-medium">Bugünkü tüm derslerin kaydı tam ✓</p>
        )}
        {pendingDersler.length > 0 && (
          <div className="space-y-1.5 text-xs">
            <p className="text-secondary">
              Bugün devamsızlığı girilmemiş <strong className="text-primary">{pendingDersler.length}</strong> dersiniz var:
            </p>
            {pendingDersler.map((d) => (
              <button
                key={d.slot.id}
                onClick={() => openPopupFor(d)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-amber-50 border border-amber-200 hover:bg-amber-100 text-left transition-colors rounded-xl"
              >
                <span className="font-medium text-primary">{d.className} {d.slot.name}</span>
                <span className="text-secondary">{d.baslangic}-{d.bitis}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Modal open={popupDers !== null} onClose={closePopup} title="Ders Başlangıç" icon={Clock} maxWidth="max-w-2xl">
        {popupDers && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-slate-50 border border-slate-200 px-3 py-2 flex justify-between"><span className="text-slate-500">Gün</span><span className="font-semibold text-slate-900">{popupDers.gun}</span></div>
              <div className="bg-slate-50 border border-slate-200 px-3 py-2 flex justify-between"><span className="text-slate-500">Saat</span><span className="font-semibold text-slate-900">{popupDers.baslangic} - {popupDers.bitis}</span></div>
              <div className="bg-slate-50 border border-slate-200 px-3 py-2 flex justify-between"><span className="text-slate-500">Sınıf</span><span className="font-semibold text-slate-900">{popupDers.className}</span></div>
              <div className="bg-slate-50 border border-slate-200 px-3 py-2 flex justify-between"><span className="text-slate-500">Ders</span><span className="font-semibold text-slate-900">{popupDers.slot.name}</span></div>
            </div>

            {!isBireyselKoc && (
              <div>
                <p className="text-[10px] font-mono text-slate-500 uppercase mb-2">Devamsızlık Bildirimi</p>
                <div className="space-y-1 max-h-48 overflow-y-auto border border-slate-100 p-2">
                  {classStudents.length === 0 && <p className="text-slate-400">Bu sınıfa kayıtlı öğrenci bulunamadı.</p>}
                  {classStudents.map((s, i) => (
                    <label key={s.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0 cursor-pointer">
                      <span className="font-medium text-slate-800">{i + 1}. {s.name}</span>
                      <span className="flex items-center gap-1.5 text-[10px] text-slate-500 p-1.5 -m-1.5">
                        <input type="checkbox" checked={absentIds.has(s.id)} onChange={() => toggleAbsent(s.id)} className="accent-slate-900 w-4 h-4" />
                        Devamsız
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-mono text-slate-500 uppercase mb-1">Bugün İşlenen Konu</label>
              <textarea
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                rows={2}
                placeholder="Örn: Trigonometri 2 (isteğe bağlı)"
                className="w-full bg-white border border-slate-300 p-2 text-xs focus:outline-none focus:border-slate-900 resize-none"
              />
            </div>

            <div className="border-t border-slate-200 pt-3 flex justify-end gap-2">
              <button onClick={closePopup} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">Kapat</button>
              <button onClick={kaydet} className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">
                <Save className="w-3.5 h-3.5" />
                <span>Kaydet</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Toast message={toast} />
    </>
  );
}
