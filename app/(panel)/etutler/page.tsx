"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, ClipboardCheck, Plus, Save, Search } from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import Toast from "@/components/ui/Toast";
import EtutBaslangicPaneli from "@/components/panel/EtutBaslangicPaneli";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { className, formatDate, getClasses, getStudents, ROSTER_EVENT } from "@/lib/data";
import {
  addEtut,
  deleteEtut,
  ETUT_EVENT,
  getEtutler,
  updateEtutStatus,
  type Etut,
  type EtutAssignType,
  type EtutStatus,
} from "@/lib/etut";
import { getAttendanceForEtut, saveAttendance } from "@/lib/etut-attendance";
import { getTeachers, TEACHERS_EVENT, type Teacher } from "@/lib/teachers";
import { usePageAccess } from "@/lib/use-access";
import { useConfirm } from "@/lib/use-confirm";
import type { ClassInfo, Student } from "@/lib/types";

const LESSONS = ["Matematik", "Fizik", "Kimya", "Biyoloji", "Türkçe", "Edebiyat", "Tarih", "Coğrafya", "İngilizce"];
const STATUS_LABEL: Record<EtutStatus, string> = {
  planlandi: "Planlandı",
  yapildi: "Yapıldı",
  iptal: "İptal",
  ertelendi: "Ertelendi",
};
const STATUS_CLASS: Record<EtutStatus, string> = {
  planlandi: "bg-sage text-olive",
  yapildi: "bg-teal/15 text-teal",
  iptal: "bg-bordo/10 text-bordo",
  ertelendi: "bg-amber-50 text-amber-700",
};

const emptyForm = {
  date: new Date().toISOString().split("T")[0],
  start: "",
  end: "",
  teacherId: "",
  lesson: "",
  topic: "",
  status: "planlandi" as EtutStatus,
  note: "",
};

const perPage = 8;

export default function EtutlerPage() {
  const acc = usePageAccess("etutler");
  const { confirm, ConfirmDialog } = useConfirm();
  const [etutler, setEtutler] = useState<Etut[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);

  const [filterStatus, setFilterStatus] = useState<"all" | EtutStatus>("all");
  const [filterClass, setFilterClass] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [assignType, setAssignType] = useState<EtutAssignType>("classes");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [form, setForm] = useState(emptyForm);

  const [attendanceEtut, setAttendanceEtut] = useState<Etut | null>(null);
  const [attendanceAbsent, setAttendanceAbsent] = useState<Set<string>>(new Set());
  const [attendanceLoaded, setAttendanceLoaded] = useState(false);

  useEffect(() => {
    async function load() {
      const [e, c, s, t] = await Promise.all([getEtutler(), getClasses(), getStudents(), getTeachers()]);
      setEtutler(e);
      setClasses(c);
      setStudents(s);
      setTeachers(t);
    }
    load();
    window.addEventListener(ETUT_EVENT, load);
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    window.addEventListener(ROSTER_EVENT, load);
    window.addEventListener(TEACHERS_EVENT, load);
    return () => {
      window.removeEventListener(ETUT_EVENT, load);
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
      window.removeEventListener(ROSTER_EVENT, load);
      window.removeEventListener(TEACHERS_EVENT, load);
    };
  }, []);

  // useSearchParams yerine window.location kullanılıyor — bkz. app/(panel)/yazililar/page.tsx
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q);
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  const rows = useMemo(() => {
    // "own": öğretmen yalnızca kendi etütlerini görür.
    const visible = acc.isOwn ? etutler.filter((e) => e.teacherId === acc.userId) : etutler;
    return visible
      .map((e) => {
        const teacher = teachers.find((t) => t.id === e.teacherId);
        const target =
          e.assignType === "classes"
            ? e.classIds.map((id) => className(id)).join(", ") || "-"
            : e.studentIds
                .map((id) => students.find((s) => s.id === id))
                .filter((s): s is Student => !!s)
                .map((s) => `${s.name} (${className(s.classId)})`)
                .join(", ") || "-";
        return { ...e, teacherName: teacher?.name ?? "-", target };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etutler, students, acc.isOwn, acc.userId]);

  const filtered = useMemo(() => {
    let data = rows;
    if (filterStatus !== "all") data = data.filter((e) => e.status === filterStatus);
    if (filterClass !== "all") {
      data = data.filter((e) =>
        e.assignType === "classes"
          ? e.classIds.some((id) => className(id) === filterClass)
          : e.studentIds.some((id) => className(students.find((s) => s.id === id)?.classId ?? "") === filterClass)
      );
    }
    if (query.trim()) {
      const q = query.toLocaleLowerCase("tr").trim();
      data = data.filter(
        (e) =>
          e.target.toLocaleLowerCase("tr").includes(q) ||
          e.teacherName.toLocaleLowerCase("tr").includes(q) ||
          e.lesson.toLocaleLowerCase("tr").includes(q) ||
          e.topic.toLocaleLowerCase("tr").includes(q)
      );
    }
    return data;
  }, [rows, filterStatus, filterClass, query, students]);

  const totalPages = Math.max(Math.ceil(filtered.length / perPage), 1);
  const safePage = Math.min(page, totalPages);
  const pageData = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  function openAdd() {
    // "own": öğretmen etütü kendi adına oluşturur — öğretmen alanı sabitlenir.
    setForm({ ...emptyForm, teacherId: acc.isOwn && acc.userId !== null ? acc.userId : "" });
    setAssignType("classes");
    setSelectedClassIds([]);
    setSelectedStudentIds([]);
    setStudentSearch("");
    setAddOpen(true);
  }

  async function submitAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!form.date || !form.start || !form.end || !form.teacherId || !form.lesson || !form.topic.trim()) {
      alert("Lütfen tüm zorunlu alanları doldurun.");
      return;
    }
    if (assignType === "classes" && selectedClassIds.length === 0) {
      alert("Lütfen en az bir sınıf seçin.");
      return;
    }
    if (assignType === "students" && selectedStudentIds.length === 0) {
      alert("Lütfen en az bir öğrenci seçin.");
      return;
    }
    try {
      await addEtut({
        date: form.date,
        start: form.start,
        end: form.end,
        teacherId: form.teacherId,
        lesson: form.lesson,
        topic: form.topic.trim(),
        assignType,
        classIds: assignType === "classes" ? selectedClassIds : [],
        studentIds: assignType === "students" ? selectedStudentIds : [],
        status: form.status,
        note: form.note.trim(),
      });
      setAddOpen(false);
      setPage(1);
      showToast("Etüt kaydı eklendi ✓");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Etüt kaydedilemedi.");
    }
  }

  async function changeStatus(id: string, current: EtutStatus) {
    const next = prompt(
      "Durumu güncelle (planlandi, yapildi, iptal, ertelendi):",
      current
    ) as EtutStatus | null;
    if (next && (["planlandi", "yapildi", "iptal", "ertelendi"] as EtutStatus[]).includes(next)) {
      await updateEtutStatus(id, next);
      showToast("Etüt durumu güncellendi ✓");
    }
  }

  async function remove(id: string) {
    if (!(await confirm("Bu etüt kaydını silmek istediğinize emin misiniz?"))) return;
    await deleteEtut(id);
    showToast("Etüt kaydı silindi.");
  }

  function attendanceTargets(etut: Etut): Student[] {
    if (etut.assignType === "students") {
      return students.filter((s) => etut.studentIds.includes(s.id));
    }
    return students.filter((s) => etut.classIds.includes(s.classId));
  }

  async function openAttendance(etut: Etut) {
    setAttendanceEtut(etut);
    setAttendanceLoaded(false);
    const existing = await getAttendanceForEtut(etut.id);
    const absent = new Set<string>();
    for (const [studentId, attended] of existing) {
      if (!attended) absent.add(studentId);
    }
    setAttendanceAbsent(absent);
    setAttendanceLoaded(true);
  }

  function toggleAttendanceAbsent(studentId: string) {
    setAttendanceAbsent((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  async function saveAttendanceModal() {
    if (!attendanceEtut) return;
    const targets = attendanceTargets(attendanceEtut);
    await saveAttendance(
      attendanceEtut.id,
      targets.map((s) => ({ studentId: s.id, attended: !attendanceAbsent.has(s.id) }))
    );
    showToast("Yoklama kaydedildi ✓");
    setAttendanceEtut(null);
  }

  // "own": etüt atama seçicileri kapsamdaki sınıf/öğrencilerle sınırlı.
  const assignableClasses = acc.isOwn ? classes.filter((c) => acc.scopedClassIds.includes(c.id)) : classes;
  const assignableStudents = acc.isOwn ? students.filter((s) => acc.scopedStudentIds.has(s.id)) : students;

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

  const inputCls = "w-full bg-card border border-border p-2.5 focus:outline-none focus:border-teal text-xs rounded-xl transition-colors";
  const labelCls = "block text-secondary font-medium mb-1.5 text-xs";

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-primary tracking-tight">Etüt Yönetimi</h1>
          <p className="text-sm text-secondary mt-0.5">Öğrencilere etüt (özel ders) planlayın, takip edin ve yönetin.</p>
        </div>
        {acc.editable && (
          <button
            onClick={openAdd}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-olive text-white font-semibold hover:bg-opacity-90 text-xs rounded-full transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Etüt Ekle</span>
          </button>
        )}
      </div>

      <EtutBaslangicPaneli />

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1 border border-border bg-card p-1 rounded-full">
          {(["all", "planlandi", "yapildi", "iptal", "ertelendi"] as const).map((f) => (
            <button
              key={f}
              onClick={() => { setFilterStatus(f); setPage(1); }}
              className={filterStatus === f ? "px-3 py-1.5 bg-primary text-white font-semibold rounded-full" : "px-3 py-1.5 hover:bg-background text-secondary rounded-full transition-colors"}
            >
              {f === "all" ? "Tümü" : STATUS_LABEL[f]}
            </button>
          ))}
        </div>

        <select
          value={filterClass}
          onChange={(e) => { setFilterClass(e.target.value); setPage(1); }}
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
            placeholder="Öğrenci veya öğretmen ara..."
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
                <th className="p-3.5 font-semibold">TARİH</th>
                <th className="p-3.5 font-semibold">SAAT</th>
                <th className="p-3.5 font-semibold">HEDEF KİTLE</th>
                <th className="p-3.5 font-semibold">ÖĞRETMEN</th>
                <th className="p-3.5 font-semibold">DERS</th>
                <th className="p-3.5 font-semibold">KONU</th>
                <th className="p-3.5 font-semibold">DURUM</th>
                <th className="p-3.5 text-right font-semibold">İŞLEM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background">
              {pageData.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-secondary">Hiç etüt kaydı bulunamadı.</td>
                </tr>
              )}
              {pageData.map((e) => (
                <tr key={e.id} className="hover:bg-background transition-colors">
                  <td className="p-3.5 text-secondary">{formatDate(e.date)}</td>
                  <td className="p-3.5 text-secondary">{e.start} - {e.end}</td>
                  <td className="p-3.5 font-medium text-primary">{e.target}</td>
                  <td className="p-3.5 text-secondary">{e.teacherName}</td>
                  <td className="p-3.5 text-secondary">{e.lesson}</td>
                  <td className="p-3.5 text-secondary">{e.topic}</td>
                  <td className="p-3.5">
                    <span className={`px-2.5 py-1 text-[10px] font-semibold uppercase rounded-full ${STATUS_CLASS[e.status]}`}>
                      {STATUS_LABEL[e.status]}
                    </span>
                  </td>
                  <td className="p-3.5 text-right whitespace-nowrap">
                    <button onClick={() => openAttendance(e)} className="text-secondary hover:text-primary mr-3 text-[11px] font-medium">Yoklama</button>
                    {acc.editable ? (
                      <>
                        <button onClick={() => changeStatus(e.id, e.status)} className="text-secondary hover:text-primary mr-3 text-[11px] font-medium">Düzenle</button>
                        <button onClick={() => remove(e.id)} className="text-bordo hover:text-bordo/80 text-[11px] font-medium">Sil</button>
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-secondary border-t border-border pt-3">
        <div>Toplam <strong className="text-primary">{filtered.length}</strong> etüt</div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setPage(Math.max(safePage - 1, 1))} className="px-3 py-1.5 border border-border bg-card text-secondary hover:bg-background rounded-full transition-colors">«</button>
          <span className="px-3 py-1.5 bg-primary text-white font-semibold rounded-full">{safePage}</span>
          <button onClick={() => setPage(Math.min(safePage + 1, totalPages))} className="px-3 py-1.5 border border-border bg-card text-secondary hover:bg-background rounded-full transition-colors">»</button>
        </div>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Etüt Ekle" icon={CalendarClock} maxWidth="max-w-2xl">
        <form onSubmit={submitAdd} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Tarih *</label>
              <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Başlangıç *</label>
              <input type="time" value={form.start} onChange={(e) => setForm((f) => ({ ...f, start: e.target.value }))} required className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Bitiş *</label>
              <input type="time" value={form.end} onChange={(e) => setForm((f) => ({ ...f, end: e.target.value }))} required className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Öğretmen *</label>
              <select
                value={form.teacherId}
                onChange={(e) => setForm((f) => ({ ...f, teacherId: e.target.value }))}
                required
                disabled={acc.isOwn}
                className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}
              >
                <option value="">Seçin</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}{t.branch ? ` (${t.branch})` : ""}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Ders *</label>
              <select value={form.lesson} onChange={(e) => setForm((f) => ({ ...f, lesson: e.target.value }))} required className={inputCls}>
                <option value="">Seçin</option>
                {LESSONS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Konu *</label>
            <input
              type="text"
              value={form.topic}
              onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
              required
              placeholder="Örn: Olasılık, Trigonometri..."
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Atama Tipi</label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAssignType("classes")}
                className={assignType === "classes" ? "px-3.5 py-1.5 bg-primary text-white font-semibold text-xs rounded-full transition-colors" : "px-3.5 py-1.5 text-secondary hover:bg-background text-xs border border-border rounded-full transition-colors"}
              >
                Sınıflar
              </button>
              <button
                type="button"
                onClick={() => setAssignType("students")}
                className={assignType === "students" ? "px-3.5 py-1.5 bg-primary text-white font-semibold text-xs rounded-full transition-colors" : "px-3.5 py-1.5 text-secondary hover:bg-background text-xs border border-border rounded-full transition-colors"}
              >
                Öğrenciler
              </button>
            </div>
          </div>

          {assignType === "classes" ? (
            <div>
              <label className={labelCls}>Sınıfları Seçin *</label>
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
              <label className={labelCls}>Öğrencileri Seçin *</label>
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
                          checked={selectedStudentIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedStudentIds((prev) => (e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)))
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Durum</label>
              <select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as EtutStatus }))} className={inputCls}>
                <option value="planlandi">Planlandı</option>
                <option value="yapildi">Yapıldı</option>
                <option value="iptal">İptal</option>
                <option value="ertelendi">Ertelendi</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Notlar</label>
              <input type="text" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Ek notlar..." className={inputCls} />
            </div>
          </div>

          <div className="pt-3 mt-1 flex justify-end gap-2 border-t border-border text-xs">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">İptal</button>
            <button type="submit" className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">Kaydet</button>
          </div>
        </form>
      </Modal>

      <Modal open={attendanceEtut !== null} onClose={() => setAttendanceEtut(null)} title="Etüt Yoklaması" icon={ClipboardCheck} maxWidth="max-w-2xl">
        {attendanceEtut && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-background border border-border px-3.5 py-2.5 rounded-xl flex justify-between"><span className="text-secondary">Ders</span><span className="font-semibold text-primary">{attendanceEtut.lesson}</span></div>
              <div className="bg-background border border-border px-3.5 py-2.5 rounded-xl flex justify-between"><span className="text-secondary">Tarih / Saat</span><span className="font-semibold text-primary">{formatDate(attendanceEtut.date)}, {attendanceEtut.start}-{attendanceEtut.end}</span></div>
            </div>
            <div>
              <p className="text-[11px] font-semibold text-secondary uppercase mb-2">
                Yoklama {!attendanceLoaded && "(yükleniyor...)"}
              </p>
              <div className="space-y-1 max-h-56 overflow-y-auto border border-border rounded-xl p-2">
                {attendanceTargets(attendanceEtut).length === 0 && (
                  <p className="text-stone">Bu etüde kayıtlı öğrenci bulunamadı.</p>
                )}
                {attendanceTargets(attendanceEtut).map((s, i) => (
                  <label key={s.id} className="flex items-center justify-between py-2 px-2 rounded-lg border-b border-background last:border-0 cursor-pointer">
                    <span className="font-medium text-primary">{i + 1}. {s.name}</span>
                    <span className={`flex items-center gap-1.5 text-[10px] p-1.5 -m-1.5 ${attendanceAbsent.has(s.id) ? "text-bordo font-semibold" : "text-secondary"}`}>
                      <input
                        type="checkbox"
                        checked={attendanceAbsent.has(s.id)}
                        disabled={!acc.editable}
                        onChange={() => toggleAttendanceAbsent(s.id)}
                        className="accent-primary w-4 h-4"
                      />
                      {attendanceAbsent.has(s.id) ? "Gelmedi" : "Geldi"}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="border-t border-border pt-3 flex justify-end gap-2">
              <button onClick={() => setAttendanceEtut(null)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">Kapat</button>
              {acc.editable && (
                <button onClick={saveAttendanceModal} className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">
                  <Save className="w-3.5 h-3.5" />
                  <span>Kaydet</span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Toast message={toast} />
      {ConfirmDialog}
    </>
  );
}
