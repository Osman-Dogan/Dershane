"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Plus, Search } from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import Toast from "@/components/ui/Toast";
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
  planlandi: "bg-blue-50 text-blue-700 border-blue-200",
  yapildi: "bg-green-50 text-green-700 border-green-200",
  iptal: "bg-red-50 text-red-700 border-red-200",
  ertelendi: "bg-amber-50 text-amber-700 border-amber-200",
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

  const inputCls = "w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900 text-xs";
  const labelCls = "block text-slate-700 font-medium mb-1 text-xs";

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Etüt Yönetimi</h1>
          <p className="text-xs text-slate-500 mt-0.5">Öğrencilere etüt (özel ders) planlayın, takip edin ve yönetin.</p>
        </div>
        {acc.editable && (
          <button
            onClick={openAdd}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-1.5 bg-slate-900 text-white font-medium hover:bg-slate-800 text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Etüt Ekle</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs">
        <div className="flex items-center gap-1 border border-slate-300 bg-white p-1 font-mono">
          {(["all", "planlandi", "yapildi", "iptal", "ertelendi"] as const).map((f) => (
            <button
              key={f}
              onClick={() => { setFilterStatus(f); setPage(1); }}
              className={filterStatus === f ? "px-3 py-1 bg-slate-900 text-white font-bold" : "px-3 py-1 hover:bg-slate-100 text-slate-600"}
            >
              {f === "all" ? "Tümü" : STATUS_LABEL[f]}
            </button>
          ))}
        </div>

        <select
          value={filterClass}
          onChange={(e) => { setFilterClass(e.target.value); setPage(1); }}
          className="bg-white border border-slate-300 px-3 py-1 text-xs font-mono focus:outline-none focus:border-slate-900"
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
            className="w-full sm:w-56 bg-slate-50 border border-slate-300 text-xs px-3 py-2 sm:py-1.5 pr-8 focus:outline-none focus:border-slate-900"
          />
          <Search className="w-3.5 h-3.5 absolute right-2 top-2.5 sm:top-2 text-slate-400" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-mono text-slate-500 uppercase">
                <th className="p-3">TARİH</th>
                <th className="p-3">SAAT</th>
                <th className="p-3">HEDEF KİTLE</th>
                <th className="p-3">ÖĞRETMEN</th>
                <th className="p-3">DERS</th>
                <th className="p-3">KONU</th>
                <th className="p-3">DURUM</th>
                <th className="p-3 text-right">İŞLEM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageData.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-slate-500">Hiç etüt kaydı bulunamadı.</td>
                </tr>
              )}
              {pageData.map((e) => (
                <tr key={e.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-3 text-slate-600 font-mono">{formatDate(e.date)}</td>
                  <td className="p-3 text-slate-600 font-mono">{e.start} - {e.end}</td>
                  <td className="p-3 font-medium text-slate-900">{e.target}</td>
                  <td className="p-3 text-slate-700">{e.teacherName}</td>
                  <td className="p-3 text-slate-600">{e.lesson}</td>
                  <td className="p-3 text-slate-700">{e.topic}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border ${STATUS_CLASS[e.status]}`}>
                      {STATUS_LABEL[e.status]}
                    </span>
                  </td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {acc.editable ? (
                      <>
                        <button onClick={() => changeStatus(e.id, e.status)} className="text-slate-600 hover:text-slate-900 mr-2 text-[11px] font-medium">Düzenle</button>
                        <button onClick={() => remove(e.id)} className="text-red-600 hover:text-red-800 text-[11px] font-medium">Sil</button>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-300">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-3">
        <div>Toplam <strong className="text-slate-900">{filtered.length}</strong> etüt</div>
        <div className="flex items-center gap-1 font-mono">
          <button onClick={() => setPage(Math.max(safePage - 1, 1))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">«</button>
          <span className="px-2 py-1 bg-slate-900 text-white font-bold">{safePage}</span>
          <button onClick={() => setPage(Math.min(safePage + 1, totalPages))} className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50">»</button>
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
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setAssignType("classes")}
                className={assignType === "classes" ? "px-3 py-1.5 bg-slate-900 text-white font-bold text-xs border border-slate-900" : "px-3 py-1.5 text-slate-600 hover:bg-slate-50 text-xs border border-slate-300"}
              >
                Sınıflar
              </button>
              <button
                type="button"
                onClick={() => setAssignType("students")}
                className={assignType === "students" ? "px-3 py-1.5 bg-slate-900 text-white font-bold text-xs border border-slate-900" : "px-3 py-1.5 text-slate-600 hover:bg-slate-50 text-xs border border-slate-300"}
              >
                Öğrenciler
              </button>
            </div>
          </div>

          {assignType === "classes" ? (
            <div>
              <label className={labelCls}>Sınıfları Seçin *</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 max-h-40 overflow-y-auto p-1 border border-slate-300 text-xs">
                {assignableClasses.map((c) => (
                  <label key={c.id} className="flex items-center gap-1.5 p-1 hover:bg-slate-50 cursor-pointer">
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
                className={`${inputCls} mb-1`}
              />
              <div className="max-h-40 overflow-y-auto border border-slate-300 text-xs">
                {studentsByClass.map(([classId, list]) => (
                  <div key={classId}>
                    <div className="font-semibold text-slate-900 px-2 py-1 bg-slate-100 border-b border-slate-200">{className(classId)}</div>
                    {list.map((s) => (
                      <label key={s.id} className="flex items-center gap-1.5 px-2 py-1 hover:bg-slate-50 cursor-pointer">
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

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 text-xs">
            <button type="button" onClick={() => setAddOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">Kaydet</button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} />
      {ConfirmDialog}
    </>
  );
}
