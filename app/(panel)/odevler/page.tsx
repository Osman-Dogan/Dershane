"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckSquare, Plus, Search, Trash2, Users } from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import OdevBildirimPaneli from "@/components/panel/OdevBildirimPaneli";
import { className, getClasses, getStudents, ROSTER_EVENT } from "@/lib/data";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { addHomework, deleteHomework, getHomeworks, HOMEWORK_EVENT, updateHomeworkProgress } from "@/lib/homeworks";
import { isOwnRecord } from "@/lib/permissions";
import { getTeacherById } from "@/lib/teachers";
import { usePageAccess } from "@/lib/use-access";
import { useConfirm } from "@/lib/use-confirm";
import Toast from "@/components/ui/Toast";
import type { ClassInfo, Homework, Student } from "@/lib/types";

const LESSONS = ["Matematik", "Fizik", "Kimya", "Biyoloji", "Türkçe", "Edebiyat", "Tarih", "Coğrafya", "İngilizce"];

function studentsFor(hw: Homework, allStudents: Student[]): Student[] {
  const ids = Object.keys(hw.progress);
  return allStudents.filter((s) => ids.includes(s.id));
}

function statusOf(hw: Homework, allStudents: Student[]): { text: string; cls: string; kind: "active" | "done" | "late" } {
  const list = studentsFor(hw, allStudents);
  const done = list.filter((s) => hw.progress[s.id]).length;
  const total = list.length;
  const doneCls = "bg-sage text-olive";
  const activeCls = "bg-amber-50 text-amber-700";
  const lateCls = "bg-bordo/10 text-bordo";
  if (total === 0) return { text: "Öğrenci Yok", cls: activeCls, kind: "active" };
  if (done === total) return { text: "Tamamlandı", cls: doneCls, kind: "done" };
  if (new Date(hw.dueDate) < new Date()) return { text: "Gecikti", cls: lateCls, kind: "late" };
  return { text: `${done}/${total} Tamamlandı`, cls: activeCls, kind: "active" };
}

const emptyForm = { title: "", lesson: "", dueDate: new Date().toISOString().split("T")[0], desc: "" };

export default function OdevlerPage() {
  const acc = usePageAccess("odevler");
  const { confirm, ConfirmDialog } = useConfirm();
  const [myBranch, setMyBranch] = useState("");
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);

  const [filter, setFilter] = useState("all");
  const [classFilter, setClassFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const perPage = 5;

  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [assignType, setAssignType] = useState<"class" | "student">("class");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState("");

  const [progressDraft, setProgressDraft] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function load() {
      const [c, s, h] = await Promise.all([getClasses(), getStudents(), getHomeworks()]);
      setClasses(c);
      setStudents(s);
      setHomeworks(h);
    }
    load();
    window.addEventListener(HOMEWORK_EVENT, load);
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    window.addEventListener(ROSTER_EVENT, load);
    return () => {
      window.removeEventListener(HOMEWORK_EVENT, load);
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
      window.removeEventListener(ROSTER_EVENT, load);
    };
  }, []);

  // useSearchParams yerine window.location kullanılıyor — bkz. app/(panel)/yazililar/page.tsx
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q);
  }, []);

  useEffect(() => {
    if (acc.userId === null) return;
    getTeacherById(acc.userId).then((t) => setMyBranch(t?.branch ?? ""));
  }, [acc.userId]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  const filtered = useMemo(() => {
    // "own": sadece kendi oluşturduğu ödevler (eski kayıtlar branş eşleşmesiyle).
    let data = acc.isOwn
      ? homeworks.filter(
          (h) => acc.userId !== null && isOwnRecord(acc.userId, h.createdBy, h.lesson === myBranch)
        )
      : [...homeworks];
    if (filter !== "all") data = data.filter((h) => statusOf(h, students).kind === filter);
    if (classFilter !== "all") data = data.filter((h) => h.class === classFilter);
    if (query.trim()) {
      const q = query.toLocaleLowerCase("tr").trim();
      data = data.filter((h) => h.title.toLocaleLowerCase("tr").includes(q));
    }
    return data;
  }, [homeworks, filter, classFilter, query, students, acc.isOwn, acc.userId, myBranch]);

  const totalPages = Math.max(Math.ceil(filtered.length / perPage), 1);
  const safePage = Math.min(page, totalPages);
  const pageData = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  function openCreate() {
    setForm(emptyForm);
    setAssignType("class");
    setSelectedClassIds([]);
    setSelectedStudents([]);
    setStudentSearch("");
    setCreateOpen(true);
  }

  function addDays(days: number) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setForm((f) => ({ ...f, dueDate: d.toISOString().split("T")[0] }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.lesson || !form.dueDate) {
      alert("Lütfen tüm zorunlu alanları doldurun.");
      return;
    }

    let cls: string;
    let targets: Student[];
    if (assignType === "class") {
      if (selectedClassIds.length === 0) {
        alert("Lütfen en az bir sınıf seçin.");
        return;
      }
      cls = className(selectedClassIds[0]);
      targets = students.filter((s) => selectedClassIds.includes(s.classId));
    } else {
      if (selectedStudents.length === 0) {
        alert("Lütfen en az bir öğrenci seçin.");
        return;
      }
      const first = students.find((s) => s.id === selectedStudents[0]);
      cls = first ? className(first.classId) : "Özel";
      targets = students.filter((s) => selectedStudents.includes(s.id));
    }

    const progress: Record<string, boolean> = {};
    targets.forEach((s) => (progress[s.id] = false));

    try {
      await addHomework({
        title: form.title.trim(),
        lesson: form.lesson,
        class: cls,
        dueDate: form.dueDate,
        type: assignType,
        studentIds: assignType === "student" ? selectedStudents : [],
        progress,
        desc: form.desc.trim(),
        createdBy: acc.userId ?? undefined,
      });
      setCreateOpen(false);
      setPage(1);
      showToast("Yeni ödev oluşturuldu ✓");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ödev kaydedilemedi.");
    }
  }

  function openDetail(id: string) {
    const hw = homeworks.find((h) => h.id === id);
    if (!hw) return;
    setProgressDraft({ ...hw.progress });
    setDetailId(id);
  }

  async function saveProgress() {
    if (detailId === null) return;
    await updateHomeworkProgress(detailId, progressDraft);
    setDetailId(null);
    showToast("Öğrenci ilerlemeleri kaydedildi ✓");
  }

  async function removeHomework(id: string) {
    if (!(await confirm("Bu ödevi silmek istediğinize emin misiniz?"))) return;
    await deleteHomework(id);
    showToast("Ödev silindi.");
  }

  const detailHw = detailId !== null ? homeworks.find((h) => h.id === detailId) : undefined;

  // "own": ödev atama seçicileri de kapsamdaki sınıf/öğrencilerle sınırlı.
  // useMemo: büyük okullarda (100+ öğrenci) bu filtre her render'da (ör. her
  // tuş vuruşunda) değil, yalnızca ilgili veri değiştiğinde yeniden hesaplanır.
  const assignableClasses = useMemo(
    () => (acc.isOwn ? classes.filter((c) => acc.scopedClassIds.includes(c.id)) : classes),
    [classes, acc.isOwn, acc.scopedClassIds]
  );
  const assignableStudents = useMemo(
    () => (acc.isOwn ? students.filter((s) => acc.scopedStudentIds.has(s.id)) : students),
    [students, acc.isOwn, acc.scopedStudentIds]
  );

  const studentsByClass = useMemo(() => {
    const q = studentSearch.toLocaleLowerCase("tr").trim();
    const grouped = new Map<string, Student[]>();
    for (const s of assignableStudents) {
      if (q && !s.name.toLocaleLowerCase("tr").includes(q) && !className(s.classId).toLocaleLowerCase("tr").includes(q)) continue;
      const arr = grouped.get(s.classId) ?? [];
      arr.push(s);
      grouped.set(s.classId, arr);
    }
    return [...grouped.entries()].sort((a, b) => className(a[0]).localeCompare(className(b[0])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [students, studentSearch, acc.isOwn, acc.userId]);

  const inputCls = "w-full bg-card border border-border p-2.5 focus:outline-none focus:border-teal rounded-xl transition-colors";

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-primary tracking-tight">Ödev Yönetimi</h1>
        {acc.editable && (
          <button
            onClick={openCreate}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-olive text-white font-semibold hover:bg-opacity-90 text-xs rounded-full transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Ödev Oluştur</span>
          </button>
        )}
      </div>

      <OdevBildirimPaneli />

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1 border border-border bg-card p-1 rounded-full">
          {[
            { value: "all", label: "Tümü" },
            { value: "active", label: "Aktif" },
            { value: "done", label: "Tamamlandı" },
            { value: "late", label: "Geciken" },
          ].map((f) => (
            <button
              key={f.value}
              onClick={() => { setFilter(f.value); setPage(1); }}
              className={filter === f.value ? "px-3 py-1.5 bg-primary text-white font-semibold rounded-full" : "px-3 py-1.5 hover:bg-background text-secondary rounded-full transition-colors"}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={classFilter}
          onChange={(e) => { setClassFilter(e.target.value); setPage(1); }}
          className="bg-card border border-border px-3 py-2 text-xs rounded-full focus:outline-none focus:border-teal transition-colors"
        >
          <option value="all">Tüm Sınıflar</option>
          {classes.map((c) => (
            <option key={c.id} value={c.name}>{c.name}</option>
          ))}
        </select>

        <div className="relative w-full sm:w-auto sm:ml-auto">
          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Ödev başlığı ara..."
            className="w-full sm:w-56 bg-card border border-border text-xs px-3 py-2.5 sm:py-2 pr-8 rounded-full focus:outline-none focus:border-teal transition-colors"
          />
          <Search className="w-3.5 h-3.5 absolute right-3 top-3 sm:top-2.5 text-stone" />
        </div>
      </div>

      <div className="bg-card border border-border overflow-hidden rounded-2xl shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-background border-b border-border text-secondary uppercase text-[11px] tracking-wide">
                <th className="p-3.5 font-semibold">ÖDEV BAŞLIĞI</th>
                <th className="p-3.5 font-semibold">DERS</th>
                <th className="p-3.5 font-semibold">SINIF / ÖĞRENCİ</th>
                <th className="p-3.5 font-semibold">TESLİM TARİHİ</th>
                <th className="p-3.5 font-semibold">DURUM</th>
                <th className="p-3.5 text-right font-semibold">İŞLEMLER</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background">
              {pageData.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-secondary">Hiç ödev bulunamadı.</td>
                </tr>
              )}
              {pageData.map((hw) => {
                const status = statusOf(hw, students);
                return (
                  <tr key={hw.id} className="hover:bg-background transition-colors">
                    <td className="p-3.5 font-semibold text-primary">
                      <button onClick={() => openDetail(hw.id)} className="hover:underline text-left">{hw.title}</button>
                    </td>
                    <td className="p-3.5 text-secondary">{hw.lesson}</td>
                    <td className="p-3.5 text-secondary">
                      {hw.type === "student" ? `${hw.class} (Özel)` : hw.class}
                    </td>
                    <td className="p-3.5 text-secondary">
                      {new Date(hw.dueDate).toLocaleDateString("tr-TR")}
                    </td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-1 text-[10px] font-semibold rounded-full ${status.cls}`}>{status.text}</span>
                    </td>
                    <td className="p-3.5 text-right whitespace-nowrap">
                      <button onClick={() => openDetail(hw.id)} className="text-secondary hover:text-primary p-1" title="Öğrenci listesini aç">
                        <Users className="w-3.5 h-3.5" />
                      </button>
                      {acc.editable && (
                        <button onClick={() => removeHomework(hw.id)} className="text-bordo hover:text-bordo/80 p-1 ml-1" title="Ödevi sil">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-secondary border-t border-border pt-3">
        <div>Toplam <strong className="text-primary">{filtered.length}</strong> ödev</div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setPage(Math.max(safePage - 1, 1))} className="px-3 py-1.5 border border-border bg-card text-secondary hover:bg-background rounded-full transition-colors">«</button>
          <span className="px-3 py-1.5 bg-primary text-white font-semibold rounded-full">{safePage}</span>
          <button onClick={() => setPage(Math.min(safePage + 1, totalPages))} className="px-3 py-1.5 border border-border bg-card text-secondary hover:bg-background rounded-full transition-colors">»</button>
        </div>
      </div>

      {/* Yeni Ödev Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Yeni Ödev Oluştur" icon={CheckSquare} maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block text-secondary font-medium mb-1.5">Ödev Başlığı *</label>
            <input type="text" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required placeholder="Örn: Trigonometri Fasikülü Test 1-4" className={inputCls} />
          </div>

          <div>
            <label className="block text-secondary font-medium mb-1.5">Ders *</label>
            <select value={form.lesson} onChange={(e) => setForm((f) => ({ ...f, lesson: e.target.value }))} required className={inputCls}>
              <option value="">Ders Seçin</option>
              {LESSONS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-secondary font-medium mb-1.5">Atama Tipi</label>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setAssignType("class")}
                className={assignType === "class" ? "px-3.5 py-1.5 bg-primary text-white font-semibold text-xs rounded-full transition-colors" : "px-3.5 py-1.5 text-secondary hover:bg-background text-xs border border-border rounded-full transition-colors"}
              >
                Sınıflar
              </button>
              <button
                type="button"
                onClick={() => setAssignType("student")}
                className={assignType === "student" ? "px-3.5 py-1.5 bg-primary text-white font-semibold text-xs rounded-full transition-colors" : "px-3.5 py-1.5 text-secondary hover:bg-background text-xs border border-border rounded-full transition-colors"}
              >
                Öğrenciler
              </button>
            </div>
          </div>

          {assignType === "class" ? (
            <div>
              <label className="block text-secondary font-medium mb-1.5">Sınıfları Seçin *</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 max-h-40 overflow-y-auto p-2 border border-border rounded-xl text-xs">
                {assignableClasses.map((c) => (
                  <label key={c.id} className="flex items-center gap-1.5 p-1 rounded-lg hover:bg-background cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedClassIds.includes(c.id)}
                      onChange={(e) =>
                        setSelectedClassIds((prev) => (e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)))
                      }
                    />
                    <span>{c.name}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-secondary font-medium mb-1.5">Öğrencileri Seçin *</label>
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Öğrenci ara..."
                className={`${inputCls} mb-1.5`}
              />
              <div className="max-h-40 overflow-y-auto border border-border rounded-xl text-xs">
                {studentsByClass.map(([classId, list]) => (
                  <div key={classId}>
                    <div className="font-semibold text-primary px-3 py-1.5 bg-background border-b border-border">{className(classId)}</div>
                    {list.map((s) => (
                      <label key={s.id} className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-background cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedStudents.includes(s.id)}
                          onChange={(e) =>
                            setSelectedStudents((prev) => (e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)))
                          }
                        />
                        <span>{s.name}</span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-secondary font-medium">Son Teslim Tarihi *</label>
              <div className="flex gap-1">
                {[3, 7, 14].map((d) => (
                  <button key={d} type="button" onClick={() => addDays(d)} className="text-[10px] bg-background border border-border px-2.5 py-1 rounded-full hover:bg-sage/40 transition-colors">
                    +{d} Gün
                  </button>
                ))}
              </div>
            </div>
            <input type="date" value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))} required className={inputCls} />
          </div>

          <div>
            <label className="block text-secondary font-medium mb-1.5">Açıklama (Opsiyonel)</label>
            <textarea value={form.desc} onChange={(e) => setForm((f) => ({ ...f, desc: e.target.value }))} rows={2} placeholder="Ödev hakkında ek notlar..." className={`${inputCls} resize-none`} />
          </div>

          <div className="pt-3 mt-1 flex justify-end gap-2 border-t border-border">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">İptal</button>
            <button type="submit" className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">Ödevi Oluştur</button>
          </div>
        </form>
      </Modal>

      {/* Ödev Detay Modal */}
      <Modal open={detailId !== null && !!detailHw} onClose={() => setDetailId(null)} title={detailHw?.title ?? "Ödev Detayı"} icon={Users} maxWidth="max-w-md">
        {detailHw && (
          <>
            <div className="text-xs space-y-2">
              <div className="flex justify-between bg-background p-2.5 border border-border rounded-xl">
                <span className="text-secondary">Ödev:</span>
                <span className="font-bold text-primary">{detailHw.title}</span>
              </div>
              <div className="flex justify-between bg-background p-2.5 border border-border rounded-xl">
                <span className="text-secondary">Ders:</span>
                <span className="font-medium text-primary">{detailHw.lesson}</span>
              </div>
              <div className="flex justify-between bg-background p-2.5 border border-border rounded-xl">
                <span className="text-secondary">Teslim Tarihi:</span>
                <span className="font-medium text-primary">{new Date(detailHw.dueDate).toLocaleDateString("tr-TR")}</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between border-b border-border pb-2 mt-3">
                <span className="text-sm font-semibold text-primary">Öğrenciler</span>
                <span className="text-[11px] text-secondary">{studentsFor(detailHw, students).length} öğrenci</span>
              </div>
              <div className="mt-2 space-y-1 text-xs max-h-72 overflow-y-auto scroll-area">
                {studentsFor(detailHw, students).map((s) => (
                  <div key={s.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-background border-b border-background">
                    <input
                      type="checkbox"
                      className="accent-primary transition-transform active:scale-90 duration-150"
                      checked={!!progressDraft[s.id]}
                      disabled={!acc.editable}
                      onChange={(e) => setProgressDraft((prev) => ({ ...prev, [s.id]: e.target.checked }))}
                    />
                    <Link href={`/ogrenci/${s.id}`} className="text-primary font-medium hover:underline">{s.name}</Link>
                    <span className="text-[11px] text-secondary ml-auto">{className(s.classId)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 mt-2 flex justify-end gap-2 border-t border-border text-xs">
              <button onClick={() => setDetailId(null)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">Kapat</button>
              {acc.editable && (
                <button onClick={saveProgress} className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">Kaydet</button>
              )}
            </div>
          </>
        )}
      </Modal>

      <Toast message={toast} />
      {ConfirmDialog}
    </>
  );
}
