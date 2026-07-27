"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, Edit, Plus, Trash2 } from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import Toast from "@/components/ui/Toast";
import { getClasses, ROSTER_EVENT } from "@/lib/data";
import {
  addDersSlot,
  DAYS,
  deleteDersSlot,
  DERS_PROGRAMI_EVENT,
  getDersProgramiForClass,
  updateDersSlot,
  type DersSlot,
} from "@/lib/ders-programi";
import { getLessonHours, LESSON_HOURS_EVENT, type LessonHour } from "@/lib/lesson-hours";
import { getTeachers, TEACHERS_EVENT, type Teacher } from "@/lib/teachers";
import { usePageAccess } from "@/lib/use-access";
import { useConfirm } from "@/lib/use-confirm";
import type { ClassInfo } from "@/lib/types";
import { DERS_OTURUMU_EVENT, getOturumlarForClass, type DersOturumu } from "@/lib/ders-oturumlari";

const emptyForm = { day: "", period: "", name: "", teacherId: "" };

// Bir ISO tarihin (YYYY-MM-DD) hangi ders programı gününe denk geldiğini
// hesaplar. Ders programında Pazar günü yoktur — o durumda null döner.
function gunAdiForDate(dateStr: string): string | null {
  const d = new Date(`${dateStr}T00:00:00`);
  const idx = d.getDay() - 1; // Pazartesi(1) -> 0
  if (idx < 0 || idx >= DAYS.length) return null;
  return DAYS[idx];
}

function bugunISO(): string {
  return new Date().toISOString().split("T")[0];
}

const GUN_KISA: Record<string, string> = {
  Pazartesi: "Pzt",
  Salı: "Sal",
  Çarşamba: "Çar",
  Perşembe: "Per",
  Cuma: "Cum",
  Cumartesi: "Cts",
};

export default function DersProgramiPage() {
  const acc = usePageAccess("dersProgrami");
  const { confirm, ConfirmDialog } = useConfirm();
  // Ders programına ders ekleme/düzenleme artık sadece tam yetkili (yönetici)
  // kullanıcılara açık — "own" seviyesindeki öğretmenler artık ders ekleyemez,
  // sadece görüntüleyebilir (bkz. supabase/migrations/0015).
  const canManage = acc.level === "full";
  const ogretmenlerAcc = usePageAccess("ogretmenler");
  const canViewTeacherProfile = ogretmenlerAcc.level !== "none";
  const [tab, setTab] = useState<"program" | "gecmis">("program");
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [periods, setPeriods] = useState<LessonHour[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [slots, setSlots] = useState<DersSlot[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [gecmisDate, setGecmisDate] = useState(bugunISO());
  const [toast, setToast] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<DersSlot | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [oturumlar, setOturumlar] = useState<DersOturumu[]>([]);
  const [mobilGun, setMobilGun] = useState(gunAdiForDate(bugunISO()) ?? DAYS[0]);

  useEffect(() => {
    async function load() {
      // acc henüz çözülmeden (ready=false) filtreleme yapılırsa isOwn=false
      // varsayılanıyla kapsam dışı veri bir an için gösterilip kaybolur.
      if (!acc.ready) return;
      const allClasses = await getClasses();
      // "own": öğretmen yalnızca kapsamındaki sınıfların programını görür.
      const cls = acc.isOwn ? allClasses.filter((c) => acc.scopedClassIds.includes(c.id)) : allClasses;
      setClasses(cls);
      setPeriods(await getLessonHours());
      setTeachers(await getTeachers());
      setSelectedClassId((prev) => (prev !== null && cls.some((c) => c.id === prev) ? prev : cls[0]?.id ?? null));
    }
    load();
    window.addEventListener(ROSTER_EVENT, load);
    window.addEventListener(LESSON_HOURS_EVENT, load);
    window.addEventListener(TEACHERS_EVENT, load);
    return () => {
      window.removeEventListener(ROSTER_EVENT, load);
      window.removeEventListener(LESSON_HOURS_EVENT, load);
      window.removeEventListener(TEACHERS_EVENT, load);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acc.ready, acc.isOwn, acc.userId, acc.scopedClassIds.join(",")]);

  useEffect(() => {
    async function loadSlots() {
      if (selectedClassId === null) return;
      const [s, o] = await Promise.all([
        getDersProgramiForClass(selectedClassId),
        getOturumlarForClass(selectedClassId),
      ]);
      setSlots(s);
      setOturumlar(o);
    }
    loadSlots();
    window.addEventListener(DERS_PROGRAMI_EVENT, loadSlots);
    window.addEventListener(DERS_OTURUMU_EVENT, loadSlots);
    return () => {
      window.removeEventListener(DERS_PROGRAMI_EVENT, loadSlots);
      window.removeEventListener(DERS_OTURUMU_EVENT, loadSlots);
    };
  }, [selectedClassId]);

  function sonOturumFor(slotId: string): DersOturumu | undefined {
    return oturumlar
      .filter((o) => o.slotId === slotId)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  const selectedClass = classes.find((c) => c.id === selectedClassId);

  function openAdd() {
    setEditingSlot(null);
    setForm(emptyForm);
    setAddOpen(true);
  }

  function canEditSlot(): boolean {
    return canManage;
  }

  function openEdit(slot: DersSlot) {
    setEditingSlot(slot);
    setForm({ day: slot.day, period: slot.period, name: slot.name, teacherId: slot.teacherId ?? "" });
    setAddOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedClassId === null) return;
    if (!form.day || !form.period || !form.name.trim()) {
      alert("Lütfen tüm zorunlu alanları doldurun.");
      return;
    }
    const input = {
      classId: selectedClassId,
      day: form.day,
      period: form.period,
      name: form.name.trim(),
      teacherId: form.teacherId || undefined,
    };
    const result = editingSlot ? await updateDersSlot(editingSlot.id, input) : await addDersSlot(input);
    if (!result.ok) {
      alert(result.reason);
      return;
    }
    setAddOpen(false);
    showToast(editingSlot ? `"${input.name}" dersi güncellendi ✓` : `"${input.name}" dersi eklendi ✓`);
  }

  async function remove(slot: DersSlot) {
    if (!(await confirm("Bu dersi silmek istediğinize emin misiniz?"))) return;
    await deleteDersSlot(slot.id);
    showToast(`"${slot.name}" dersi silindi.`);
  }

  const inputCls = "w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900 text-xs";
  const labelCls = "block text-slate-700 font-medium mb-1 text-xs";

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Ders Programı</h1>
          {selectedClass && (
            <span className="font-bold text-slate-900 bg-slate-100 border border-slate-200 px-3 py-1 text-sm">{selectedClass.name}</span>
          )}
        </div>
        {canManage && tab === "program" && (
          <button
            onClick={openAdd}
            disabled={selectedClassId === null}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-1.5 bg-slate-900 text-white font-medium hover:bg-slate-800 text-xs disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ders Ekle</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 border border-slate-300 bg-white p-1 text-xs font-mono w-fit">
        <button
          onClick={() => setTab("program")}
          className={tab === "program" ? "px-3 py-1 bg-slate-900 text-white font-bold" : "px-3 py-1 hover:bg-slate-100 text-slate-600"}
        >
          Program
        </button>
        <button
          onClick={() => setTab("gecmis")}
          className={tab === "gecmis" ? "px-3 py-1 bg-slate-900 text-white font-bold" : "px-3 py-1 hover:bg-slate-100 text-slate-600"}
        >
          Geçmiş
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {classes.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedClassId(c.id)}
            className={
              c.id === selectedClassId
                ? "border border-slate-900 bg-slate-900 text-white px-4 py-2.5 sm:py-1.5 text-xs font-medium"
                : "border border-slate-300 bg-white text-slate-600 px-4 py-2.5 sm:py-1.5 text-xs font-medium hover:bg-slate-50"
            }
          >
            {c.name}
          </button>
        ))}
      </div>

      {tab === "program" && (
      <div key={selectedClassId} className="lg:hidden space-y-3 animate-content-in">
        <div className="flex flex-wrap items-center gap-1.5">
          {DAYS.map((d) => (
            <button
              key={d}
              onClick={() => setMobilGun(d)}
              className={
                d === mobilGun
                  ? "border border-slate-900 bg-slate-900 text-white px-3 py-2 text-[11px] font-medium"
                  : "border border-slate-300 bg-white text-slate-600 px-3 py-2 text-[11px] font-medium hover:bg-slate-50"
              }
            >
              {GUN_KISA[d]}
            </button>
          ))}
        </div>
        <div className="bg-white border border-slate-200 divide-y divide-slate-100">
          {periods.map((p) => {
            const slot = slots.find((s) => s.day === mobilGun && s.period === p.id);
            const teacher = slot?.teacherId ? teachers.find((t) => t.id === slot.teacherId) : undefined;
            const sonOturum = slot ? sonOturumFor(slot.id) : undefined;
            return (
              <div key={p.id} className="p-3 flex items-start justify-between gap-2 text-xs">
                <div className="flex gap-3">
                  <div className="shrink-0 w-16">
                    <div className="font-mono text-slate-600">{p.label}</div>
                    <div className="text-[10px] text-slate-400">{p.start}-{p.end}</div>
                  </div>
                  {slot ? (
                    <div>
                      <div className="font-medium text-slate-900">{slot.name}</div>
                      {teacher && (
                        canViewTeacherProfile ? (
                          <Link href={`/ogretmenler?teacher=${teacher.id}`} className="text-[11px] text-slate-500 hover:underline hover:text-slate-900">
                            {teacher.name}
                          </Link>
                        ) : (
                          <div className="text-[11px] text-slate-500">{teacher.name}</div>
                        )
                      )}
                      {sonOturum?.topic && (
                        <div className="text-[10px] text-slate-400 italic mt-0.5">Son konu: {sonOturum.topic}</div>
                      )}
                    </div>
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </div>
                {slot && canEditSlot() && (
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => openEdit(slot)} className="text-slate-400 hover:text-slate-900 p-2" title="Düzenle">
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => remove(slot)} className="text-red-400 hover:text-red-700 p-2" title="Sil">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {tab === "program" && (
      <div key={selectedClassId} className="hidden lg:block bg-white border border-slate-200 overflow-x-auto animate-content-in">
        <table className="w-full">
          <thead>
            <tr>
              <th className="min-w-[90px] bg-slate-50 font-mono uppercase text-[11px] text-slate-500 border-b border-slate-200 p-2">Ders Saati</th>
              {DAYS.map((d) => (
                <th key={d} className="bg-slate-50 font-mono uppercase text-[11px] text-slate-500 border-b border-slate-200 p-2 text-center">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/50">
                <td className="p-2 text-center border-b border-slate-100">
                  <div className="font-mono text-slate-600 text-xs">{p.label}</div>
                  <div className="text-[9px] text-slate-400">{p.start}-{p.end}</div>
                </td>
                {DAYS.map((day) => {
                  const slot = slots.find((s) => s.day === day && s.period === p.id);
                  const teacher = slot?.teacherId ? teachers.find((t) => t.id === slot.teacherId) : undefined;
                  const sonOturum = slot ? sonOturumFor(slot.id) : undefined;
                  return (
                    <td key={day} className="p-2 text-center border-b border-slate-100 align-middle relative group">
                      {slot ? (
                        <>
                          <div className="font-medium text-slate-900 text-xs">{slot.name}</div>
                          {teacher && (
                            canViewTeacherProfile ? (
                              <Link href={`/ogretmenler?teacher=${teacher.id}`} className="block text-[10px] text-slate-500 hover:underline hover:text-slate-900">
                                {teacher.name}
                              </Link>
                            ) : (
                              <div className="text-[10px] text-slate-500">{teacher.name}</div>
                            )
                          )}
                          {sonOturum?.topic && (
                            <div className="text-[9px] text-slate-400 italic mt-0.5" title={`${sonOturum.date} tarihli son konu`}>
                              Son konu: {sonOturum.topic}
                            </div>
                          )}
                          {canEditSlot() && (
                            <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => openEdit(slot)} className="text-slate-400 hover:text-slate-900 p-0.5" title="Düzenle">
                                <Edit className="w-3 h-3" />
                              </button>
                              <button onClick={() => remove(slot)} className="text-red-400 hover:text-red-700 p-0.5" title="Sil">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-slate-300 text-xs">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {tab === "program" && (
        <div className="text-[10px] text-slate-400 border-t border-slate-200 pt-3 flex justify-between">
          <span>Toplam {slots.length} ders ({selectedClass?.name ?? "-"})</span>
          <span>Ders eklemek için &quot;Ders Ekle&quot; butonunu kullanın.</span>
        </div>
      )}

      {tab === "gecmis" && (
        <div className="animate-content-in">
          <GecmisGorunumu
            gecmisDate={gecmisDate}
            setGecmisDate={setGecmisDate}
            slots={slots}
            periods={periods}
            teachers={teachers}
            oturumlar={oturumlar}
            selectedClassName={selectedClass?.name}
          />
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title={editingSlot ? "Ders Düzenle" : "Ders Ekle"} icon={CalendarPlus} maxWidth="max-w-md">
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className={labelCls}>Gün *</label>
            <select value={form.day} onChange={(e) => setForm((f) => ({ ...f, day: e.target.value }))} required className={inputCls}>
              <option value="">Gün Seçin</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Ders Saati *</label>
            <select value={form.period} onChange={(e) => setForm((f) => ({ ...f, period: e.target.value }))} required className={inputCls}>
              <option value="">Ders Saati Seçin</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>{p.label} ({p.start} - {p.end})</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Ders *</label>
            <input type="text" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required placeholder="Örn: Matematik" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Öğretmen</label>
            <select
              value={form.teacherId}
              onChange={(e) => setForm((f) => ({ ...f, teacherId: e.target.value }))}
              className={inputCls}
            >
              <option value="">Seçin</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.name}{t.branch ? ` (${t.branch})` : ""}</option>
              ))}
            </select>
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 text-xs">
            <button type="button" onClick={() => setAddOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">{editingSlot ? "Güncelle" : "Ekle"}</button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} />
      {ConfirmDialog}
    </>
  );
}

function GecmisGorunumu({
  gecmisDate,
  setGecmisDate,
  slots,
  periods,
  teachers,
  oturumlar,
  selectedClassName,
}: {
  gecmisDate: string;
  setGecmisDate: (v: string) => void;
  slots: DersSlot[];
  periods: LessonHour[];
  teachers: Teacher[];
  oturumlar: DersOturumu[];
  selectedClassName: string | undefined;
}) {
  const inputCls = "w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900 text-xs";

  const emptyStateCls = "text-xs text-slate-400 italic py-8 text-center border border-slate-200 bg-white";

  let body: React.ReactNode;

  if (gecmisDate > bugunISO()) {
    body = <p className={emptyStateCls}>Seçilen tarih henüz gelmedi.</p>;
  } else {
    const gun = gunAdiForDate(gecmisDate);
    const gunSlots = gun
      ? [...slots.filter((s) => s.day === gun)].sort(
          (a, b) => periods.findIndex((p) => p.id === a.period) - periods.findIndex((p) => p.id === b.period)
        )
      : [];
    if (gunSlots.length === 0) {
      body = <p className={emptyStateCls}>Bu tarihte planlanmış ders bulunmuyor.</p>;
    } else {
      body = (
        <div className="bg-white border border-slate-200 divide-y divide-slate-100">
          {gunSlots.map((slot) => {
            const period = periods.find((p) => p.id === slot.period);
            const teacher = slot.teacherId ? teachers.find((t) => t.id === slot.teacherId) : undefined;
            const oturum = oturumlar.find((o) => o.slotId === slot.id && o.date === gecmisDate);
            return (
              <div key={slot.id} className="p-3 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-medium text-slate-900">{slot.name}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="font-mono text-slate-500">{period?.label} ({period?.start}-{period?.end})</span>
                  </div>
                  <span className="text-slate-500">{teacher?.name ?? "-"}</span>
                </div>
                {oturum &&
                  (oturum.topic ? (
                    <p className="text-[11px] text-slate-400 mt-1">İşlenen Konu: {oturum.topic}</p>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic mt-1">— konu girilmedi</p>
                  ))}
              </div>
            );
          })}
        </div>
      );
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-slate-700">Tarih</label>
        <input
          type="date"
          value={gecmisDate}
          onChange={(e) => setGecmisDate(e.target.value)}
          className={`${inputCls} w-44`}
        />
      </div>
      {body}
      <div className="text-[10px] text-slate-400 border-t border-slate-200 pt-3">
        {selectedClassName ?? "-"} sınıfının geçmiş ders kayıtları.
      </div>
    </>
  );
}
