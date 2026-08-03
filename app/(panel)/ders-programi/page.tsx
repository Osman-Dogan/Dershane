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
  // Bireysel koç hesabında bu sayfa "Kişisel Program" olarak görünür —
  // sadece etiket değişir, veri modeli/mantık aynı kalır.
  const isBireyselKoc = acc.session?.accountType === "bireysel_kocluk";
  const pageTitle = isBireyselKoc ? "Kişisel Program" : "Ders Programı";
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

  const inputCls = "w-full bg-card border border-border p-2.5 focus:outline-none focus:border-teal text-xs rounded-xl transition-colors";
  const labelCls = "block text-secondary font-medium mb-1.5 text-xs";

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-primary tracking-tight">{pageTitle}</h1>
          {selectedClass && (
            <span className="font-semibold text-olive bg-sage px-3 py-1 text-sm rounded-full">{selectedClass.name}</span>
          )}
        </div>
        {canManage && tab === "program" && (
          <button
            onClick={openAdd}
            disabled={selectedClassId === null}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-olive text-white font-semibold hover:bg-opacity-90 text-xs disabled:opacity-40 rounded-full transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ders Ekle</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 border border-border bg-card p-1 text-xs w-fit rounded-full">
        <button
          onClick={() => setTab("program")}
          className={tab === "program" ? "px-4 py-1.5 bg-primary text-white font-semibold rounded-full" : "px-4 py-1.5 hover:bg-background text-secondary rounded-full transition-colors"}
        >
          Program
        </button>
        <button
          onClick={() => setTab("gecmis")}
          className={tab === "gecmis" ? "px-4 py-1.5 bg-primary text-white font-semibold rounded-full" : "px-4 py-1.5 hover:bg-background text-secondary rounded-full transition-colors"}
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
                ? "border border-primary bg-primary text-white px-4 py-2.5 sm:py-1.5 text-xs font-semibold rounded-full transition-colors"
                : "border border-border bg-card text-secondary px-4 py-2.5 sm:py-1.5 text-xs font-medium hover:bg-background rounded-full transition-colors"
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
                  ? "border border-primary bg-primary text-white px-3 py-2 text-[11px] font-semibold rounded-full transition-colors"
                  : "border border-border bg-card text-secondary px-3 py-2 text-[11px] font-medium hover:bg-background rounded-full transition-colors"
              }
            >
              {GUN_KISA[d]}
            </button>
          ))}
        </div>
        <div className="bg-card border border-border divide-y divide-background rounded-2xl shadow-soft overflow-hidden">
          {periods.map((p) => {
            const slot = slots.find((s) => s.day === mobilGun && s.period === p.id);
            const teacher = slot?.teacherId ? teachers.find((t) => t.id === slot.teacherId) : undefined;
            const sonOturum = slot ? sonOturumFor(slot.id) : undefined;
            return (
              <div key={p.id} className="p-3.5 flex items-start justify-between gap-2 text-xs">
                <div className="flex gap-3">
                  <div className="shrink-0 w-16">
                    <div className="text-secondary font-medium">{p.label}</div>
                    <div className="text-[10px] text-stone">{p.start}-{p.end}</div>
                  </div>
                  {slot ? (
                    <div>
                      <div className="font-medium text-primary">{slot.name}</div>
                      {teacher && (
                        canViewTeacherProfile ? (
                          <Link href={`/ogretmenler?teacher=${teacher.id}`} className="text-[11px] text-secondary hover:underline hover:text-primary">
                            {teacher.name}
                          </Link>
                        ) : (
                          <div className="text-[11px] text-secondary">{teacher.name}</div>
                        )
                      )}
                      {sonOturum?.topic && (
                        <div className="text-[10px] text-stone italic mt-0.5">Son konu: {sonOturum.topic}</div>
                      )}
                    </div>
                  ) : (
                    <span className="text-stone">—</span>
                  )}
                </div>
                {slot && canEditSlot() && (
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => openEdit(slot)} className="text-stone hover:text-primary p-2" title="Düzenle">
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => remove(slot)} className="text-bordo/70 hover:text-bordo p-2" title="Sil">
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
      <div key={selectedClassId} className="hidden lg:block bg-card border border-border overflow-x-auto animate-content-in rounded-2xl shadow-soft">
        <table className="w-full">
          <thead>
            <tr>
              <th className="min-w-[90px] bg-background font-semibold uppercase text-[11px] text-secondary border-b border-border p-3">Ders Saati</th>
              {DAYS.map((d) => (
                <th key={d} className="bg-background font-semibold uppercase text-[11px] text-secondary border-b border-border p-3 text-center">{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((p) => (
              <tr key={p.id} className="hover:bg-background/50 transition-colors">
                <td className="p-3 text-center border-b border-background">
                  <div className="text-secondary font-medium text-xs">{p.label}</div>
                  <div className="text-[9px] text-stone">{p.start}-{p.end}</div>
                </td>
                {DAYS.map((day) => {
                  const slot = slots.find((s) => s.day === day && s.period === p.id);
                  const teacher = slot?.teacherId ? teachers.find((t) => t.id === slot.teacherId) : undefined;
                  const sonOturum = slot ? sonOturumFor(slot.id) : undefined;
                  return (
                    <td key={day} className="p-3 text-center border-b border-background align-middle relative group">
                      {slot ? (
                        <>
                          <div className="font-medium text-primary text-xs">{slot.name}</div>
                          {teacher && (
                            canViewTeacherProfile ? (
                              <Link href={`/ogretmenler?teacher=${teacher.id}`} className="block text-[10px] text-secondary hover:underline hover:text-primary">
                                {teacher.name}
                              </Link>
                            ) : (
                              <div className="text-[10px] text-secondary">{teacher.name}</div>
                            )
                          )}
                          {sonOturum?.topic && (
                            <div className="text-[9px] text-stone italic mt-0.5" title={`${sonOturum.date} tarihli son konu`}>
                              Son konu: {sonOturum.topic}
                            </div>
                          )}
                          {canEditSlot() && (
                            <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => openEdit(slot)} className="text-stone hover:text-primary p-0.5" title="Düzenle">
                                <Edit className="w-3 h-3" />
                              </button>
                              <button onClick={() => remove(slot)} className="text-bordo/70 hover:text-bordo p-0.5" title="Sil">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-stone text-xs">—</span>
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
        <div className="text-[11px] text-secondary border-t border-border pt-3 flex justify-between">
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
          <div className="pt-3 mt-1 flex justify-end gap-2 border-t border-border text-xs">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">İptal</button>
            <button type="submit" className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">{editingSlot ? "Güncelle" : "Ekle"}</button>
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
  const inputCls = "w-full bg-card border border-border p-2.5 focus:outline-none focus:border-teal text-xs rounded-xl transition-colors";

  const emptyStateCls = "text-xs text-stone italic py-8 text-center border border-border bg-card rounded-2xl";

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
        <div className="bg-card border border-border divide-y divide-background rounded-2xl shadow-soft overflow-hidden">
          {gunSlots.map((slot) => {
            const period = periods.find((p) => p.id === slot.period);
            const teacher = slot.teacherId ? teachers.find((t) => t.id === slot.teacherId) : undefined;
            const oturum = oturumlar.find((o) => o.slotId === slot.id && o.date === gecmisDate);
            return (
              <div key={slot.id} className="p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-medium text-primary">{slot.name}</span>
                    <span className="text-stone mx-1.5">·</span>
                    <span className="text-secondary">{period?.label} ({period?.start}-{period?.end})</span>
                  </div>
                  <span className="text-secondary">{teacher?.name ?? "-"}</span>
                </div>
                {oturum &&
                  (oturum.topic ? (
                    <p className="text-[11px] text-secondary mt-1">İşlenen Konu: {oturum.topic}</p>
                  ) : (
                    <p className="text-[11px] text-stone italic mt-1">— konu girilmedi</p>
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
        <label className="text-xs font-medium text-secondary">Tarih</label>
        <input
          type="date"
          value={gecmisDate}
          onChange={(e) => setGecmisDate(e.target.value)}
          className={`${inputCls} w-44`}
        />
      </div>
      {body}
      <div className="text-[11px] text-secondary border-t border-border pt-3">
        {selectedClassName ?? "-"} sınıfının geçmiş ders kayıtları.
      </div>
    </>
  );
}
