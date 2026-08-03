"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Download, Plus, Search, X } from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import Toast from "@/components/ui/Toast";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { getClasses, className, formatDate, getStudents } from "@/lib/data";
import { isOwnRecord } from "@/lib/permissions";
import { getTeacherById, getTeachers, type Teacher } from "@/lib/teachers";
import { usePageAccess } from "@/lib/use-access";
import { useConfirm } from "@/lib/use-confirm";
import type { ClassInfo, Student } from "@/lib/types";
import {
  addLesson,
  addWrittenExam,
  deleteWrittenExam,
  getLessons,
  getWrittenExams,
  isLessonInUse,
  removeLesson,
  updateWrittenExam,
  WRITTEN_EXAMS_EVENT,
} from "@/lib/written-exams";
import type { WrittenExam } from "@/lib/types";

const EXAM_TYPES = ["1. Yazılı", "2. Yazılı", "3. Yazılı", "Sözlü", "Proje", "Performans"];
const perPage = 8;

const emptyForm = { studentId: "", lesson: "", examType: "", date: new Date().toISOString().split("T")[0], score: "", desc: "" };

export default function YazililarPage() {
  const acc = usePageAccess("yazililar");
  const { confirm, ConfirmDialog } = useConfirm();
  const ogretmenlerAcc = usePageAccess("ogretmenler");
  const canViewTeacherProfile = ogretmenlerAcc.level !== "none";
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  // "own": öğrenci seçici de kapsamdaki öğrencilerle sınırlı.
  const students = acc.isOwn ? allStudents.filter((s) => acc.scopedStudentIds.has(s.id)) : allStudents;
  const [myBranch, setMyBranch] = useState("");
  const [writtenExams, setWrittenExams] = useState<WrittenExam[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [lessons, setLessons] = useState<string[]>([]);
  const [filterLesson, setFilterLesson] = useState("all");
  const [filterClass, setFilterClass] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [newLessonName, setNewLessonName] = useState("");

  useEffect(() => {
    async function load() {
      const [w, l] = await Promise.all([getWrittenExams(), getLessons()]);
      setWrittenExams(w);
      setLessons(l);
    }
    load();
    window.addEventListener(WRITTEN_EXAMS_EVENT, load);
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => {
      window.removeEventListener(WRITTEN_EXAMS_EVENT, load);
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
    };
  }, []);

  useEffect(() => {
    Promise.all([getClasses(), getStudents()]).then(([c, s]) => {
      setClasses(c);
      setAllStudents(s);
    });
  }, []);

  useEffect(() => {
    getTeachers().then(setTeachers);
  }, []);

  useEffect(() => {
    if (acc.userId === null) return;
    getTeacherById(acc.userId).then((t) => setMyBranch(t?.branch ?? ""));
  }, [acc.userId]);

  // useSearchParams yerine window.location kullanılıyor — bkz. app/page.tsx
  // notları: useSearchParams + Suspense bu projede sayfanın görünmez kalmasına yol açmıştı.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) setQuery(q);
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  const rows = useMemo(() => {
    // "own": sadece kendi girdiği kayıtlar (eski kayıtlar için branş +
    // öğrenci kapsam eşleşmesi sezgisi kullanılır — bkz. lib/permissions.ts).
    const visible = acc.isOwn
      ? writtenExams.filter((w) =>
          acc.userId !== null &&
          isOwnRecord(
            acc.userId,
            w.createdBy,
            w.lesson === myBranch && acc.scopedStudentIds.has(w.studentId)
          )
        )
      : writtenExams;
    return visible
      .map((w) => {
        const student = allStudents.find((s) => s.id === w.studentId);
        const teacher = w.createdBy ? teachers.find((t) => t.id === w.createdBy) : undefined;
        return {
          ...w,
          studentName: student?.name ?? "Öğrenci",
          classId: student?.classId ?? "",
          className: student ? className(student.classId) : "-",
          teacherId: teacher?.id,
          teacherName: teacher?.name ?? "-",
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writtenExams, acc.isOwn, acc.userId, myBranch, teachers]);

  const filtered = useMemo(() => {
    let data = rows;
    if (filterLesson !== "all") data = data.filter((w) => w.lesson === filterLesson);
    if (filterClass !== "all") data = data.filter((w) => w.className === filterClass);
    const q = query.toLocaleLowerCase("tr").trim();
    if (q) data = data.filter((w) => w.studentName.toLocaleLowerCase("tr").includes(q) || w.lesson.toLocaleLowerCase("tr").includes(q));
    return data;
  }, [rows, filterLesson, filterClass, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const pageData = filtered.slice((page - 1) * perPage, (page - 1) * perPage + perPage);

  function openAdd() {
    setForm(emptyForm);
    setAddOpen(true);
  }

  async function submitAdd(e: React.FormEvent) {
    e.preventDefault();
    const studentId = form.studentId;
    const score = parseInt(form.score, 10);
    if (!studentId || !form.lesson || !form.examType || !form.date || Number.isNaN(score)) {
      alert("Lütfen tüm zorunlu alanları doldurun.");
      return;
    }
    try {
      await addWrittenExam({
        studentId,
        lesson: form.lesson,
        examType: form.examType,
        date: form.date,
        score,
        desc: form.desc.trim() || undefined,
        createdBy: acc.userId ?? undefined,
      });
      setAddOpen(false);
      showToast("Yazılı kaydı eklendi ✓");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Yazılı kaydedilemedi.");
    }
  }

  function openEdit(w: WrittenExam) {
    setEditingId(w.id);
    setForm({
      studentId: w.studentId,
      lesson: w.lesson,
      examType: w.examType,
      date: w.date,
      score: String(w.score),
      desc: w.desc ?? "",
    });
    setEditOpen(true);
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editingId === null) return;
    const studentId = form.studentId;
    const score = parseInt(form.score, 10);
    if (!studentId || !form.lesson || !form.examType || !form.date || Number.isNaN(score)) {
      alert("Lütfen tüm zorunlu alanları doldurun.");
      return;
    }
    try {
      await updateWrittenExam(editingId, { studentId, lesson: form.lesson, examType: form.examType, date: form.date, score, desc: form.desc.trim() || undefined });
      setEditOpen(false);
      showToast("Yazılı kaydı güncellendi ✓");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Yazılı kaydı güncellenemedi.");
    }
  }

  async function remove(w: WrittenExam) {
    if (!(await confirm(`${students.find((s) => s.id === w.studentId)?.name ?? "Bu"} öğrencisinin ${w.lesson} yazılı kaydını silmek istediğinize emin misiniz?`))) return;
    await deleteWrittenExam(w.id);
    showToast("Yazılı kaydı silindi.");
  }

  async function handleAddLesson() {
    const name = newLessonName.trim();
    if (!name) return;
    if (lessons.includes(name)) {
      alert("Bu ders zaten mevcut.");
      return;
    }
    await addLesson(name);
    setNewLessonName("");
    showToast(`"${name}" dersi eklendi ✓`);
  }

  async function handleRemoveLesson(name: string) {
    if (await isLessonInUse(name)) {
      alert(`"${name}" dersi kullanımda olduğu için silinemez. Önce bu dersteki yazılı kayıtlarını silin.`);
      return;
    }
    if (!(await confirm(`"${name}" dersini silmek istediğinize emin misiniz?`))) return;
    await removeLesson(name);
    showToast(`"${name}" dersi silindi.`);
  }

  async function downloadReport() {
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: "Yazılı Notları Raporu",
      subtitle: "Dershane Rehberlik & Takip Sistemi",
      meta: [
        { label: "Kayıt Sayısı", value: String(filtered.length) },
        { label: "Ders Filtresi", value: filterLesson === "all" ? "Tümü" : filterLesson },
        { label: "Sınıf Filtresi", value: filterClass === "all" ? "Tümü" : filterClass },
      ],
      sections: [
        {
          columns: ["Öğrenci", "Sınıf", "Ders", "Yazılı Türü", "Tarih", "Not"],
          rows: filtered.map((w) => [w.studentName, w.className, w.lesson, w.examType, formatDate(w.date), String(w.score)]),
        },
      ],
      filename: "yazili-notlari-raporu.pdf",
    });
  }

  const inputCls = "w-full p-2.5 rounded-xl border border-border bg-card text-xs focus:outline-none focus:border-teal transition-colors";
  const labelCls = "block text-[11px] font-semibold text-secondary mb-1.5 uppercase tracking-wide";

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  return (
    <>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold text-primary tracking-tight">Yazılı Yönetimi</h1>
          <p className="text-sm text-secondary mt-0.5">Öğrenci yazılı notlarını ekleyin, listeleyin ve yönetin.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={downloadReport}
            className="flex items-center gap-1.5 px-4 py-2 border border-border bg-card hover:bg-background font-medium text-primary text-xs rounded-full transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Rapor İndir</span>
          </button>
          {acc.level === "full" && (
            <button
              onClick={() => setLessonModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 border border-border bg-card hover:bg-background font-medium text-primary text-xs rounded-full transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Ders Yönetimi</span>
            </button>
          )}
          {acc.editable && (
            <button onClick={openAdd} className="flex items-center gap-1.5 px-4 py-2 bg-olive text-white font-semibold hover:bg-opacity-90 text-xs rounded-full transition-colors">
              <Plus className="w-3.5 h-3.5" />
              <span>Yazılı Ekle</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1 border border-border bg-card p-1 rounded-full flex-wrap">
          <button
            onClick={() => {
              setFilterLesson("all");
              setPage(1);
            }}
            className={filterLesson === "all" ? "px-3 py-1.5 bg-primary text-white font-semibold rounded-full" : "px-3 py-1.5 hover:bg-background text-secondary rounded-full transition-colors"}
          >
            Tümü
          </button>
          {lessons.map((lesson) => (
            <button
              key={lesson}
              onClick={() => {
                setFilterLesson(lesson);
                setPage(1);
              }}
              className={filterLesson === lesson ? "px-3 py-1.5 bg-primary text-white font-semibold rounded-full" : "px-3 py-1.5 hover:bg-background text-secondary rounded-full transition-colors"}
            >
              {lesson}
            </button>
          ))}
        </div>

        <select
          value={filterClass}
          onChange={(e) => {
            setFilterClass(e.target.value);
            setPage(1);
          }}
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
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Öğrenci adı veya ders ara..."
            className="w-full sm:w-56 bg-card border border-border text-xs px-3 py-2.5 sm:py-2 pr-8 rounded-full focus:outline-none focus:border-teal transition-colors"
          />
          <Search className="w-3.5 h-3.5 absolute right-3 top-3 sm:top-2.5 text-stone" />
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-background border-b border-border text-secondary uppercase">
                <th className="p-3">ÖĞRENCİ</th>
                <th className="p-3">SINIF</th>
                <th className="p-3">DERS</th>
                <th className="p-3">YAZILI TÜRÜ</th>
                <th className="p-3">TARİH</th>
                <th className="p-3">NOT</th>
                <th className="p-3">GİREN ÖĞRETMEN</th>
                <th className="p-3 text-right">İŞLEM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-background">
              {pageData.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-secondary">Hiç yazılı kaydı bulunamadı.</td>
                </tr>
              )}
              {pageData.map((w) => {
                const scoreColor = w.score >= 70 ? "text-olive" : w.score >= 50 ? "text-amber-700" : "text-bordo";
                return (
                  <tr key={w.id} className="hover:bg-background transition-colors">
                    <td className="p-3 font-medium text-primary">
                      <Link href={`/ogrenci/${w.studentId}`} className="hover:underline">{w.studentName}</Link>
                    </td>
                    <td className="p-3 text-secondary">{w.className}</td>
                    <td className="p-3 text-primary">{w.lesson}</td>
                    <td className="p-3 text-secondary">{w.examType}</td>
                    <td className="p-3 text-secondary">{formatDate(w.date)}</td>
                    <td className={`p-3 font-bold ${scoreColor}`}>{w.score}</td>
                    <td className="p-3 text-secondary">
                      {w.teacherId && canViewTeacherProfile ? (
                        <Link href={`/ogretmenler?teacher=${w.teacherId}`} className="hover:underline">{w.teacherName}</Link>
                      ) : (
                        w.teacherName
                      )}
                    </td>
                    <td className="p-3 text-right">
                      {acc.editable ? (
                        <>
                          <button onClick={() => openEdit(w)} className="text-secondary hover:text-primary mr-2 text-[11px] font-medium">Düzenle</button>
                          <button onClick={() => remove(w)} className="text-bordo hover:text-bordo/80 text-[11px] font-medium">Sil</button>
                        </>
                      ) : (
                        <span className="text-[10px] text-stone">—</span>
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
        <div>Toplam <strong className="text-primary">{filtered.length}</strong> yazılı kaydı</div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 border border-border bg-card text-secondary hover:bg-background rounded-full transition-colors">«</button>
          <span className="px-3 py-1.5 bg-primary text-white font-semibold rounded-full">{page}</span>
          <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-3 py-1.5 border border-border bg-card text-secondary hover:bg-background rounded-full transition-colors">»</button>
        </div>
      </div>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Yazılı Ekle" icon={Plus} maxWidth="max-w-lg">
        <form onSubmit={submitAdd} className="space-y-3 text-xs">
          <div>
            <label className={labelCls}>Öğrenci *</label>
            <select value={form.studentId} onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))} required className={inputCls}>
              <option value="">Öğrenci Seçin</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({className(s.classId)})</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Ders *</label>
            <select value={form.lesson} onChange={(e) => setForm((f) => ({ ...f, lesson: e.target.value }))} required className={inputCls}>
              <option value="">Ders Seçin</option>
              {lessons.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Yazılı Türü *</label>
            <select value={form.examType} onChange={(e) => setForm((f) => ({ ...f, examType: e.target.value }))} required className={inputCls}>
              <option value="">Tür Seçin</option>
              {EXAM_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Tarih *</label>
            <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Not (0-100) *</label>
            <input type="number" min={0} max={100} value={form.score} onChange={(e) => setForm((f) => ({ ...f, score: e.target.value }))} required placeholder="Örn: 85" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Açıklama (Opsiyonel)</label>
            <textarea rows={2} value={form.desc} onChange={(e) => setForm((f) => ({ ...f, desc: e.target.value }))} placeholder="Ek notlar..." className={`${inputCls} resize-none`} />
          </div>
          <div className="pt-3 flex justify-end gap-2 border-t border-border">
            <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">İptal</button>
            <button type="submit" className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">Kaydet</button>
          </div>
        </form>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Yazılı Düzenle" icon={Plus} maxWidth="max-w-lg">
        <form onSubmit={submitEdit} className="space-y-3 text-xs">
          <div>
            <label className={labelCls}>Öğrenci</label>
            <select value={form.studentId} onChange={(e) => setForm((f) => ({ ...f, studentId: e.target.value }))} className={inputCls}>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({className(s.classId)})</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Ders</label>
            <select value={form.lesson} onChange={(e) => setForm((f) => ({ ...f, lesson: e.target.value }))} className={inputCls}>
              {lessons.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Yazılı Türü</label>
            <select value={form.examType} onChange={(e) => setForm((f) => ({ ...f, examType: e.target.value }))} className={inputCls}>
              {EXAM_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Tarih</label>
            <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Not (0-100)</label>
            <input type="number" min={0} max={100} value={form.score} onChange={(e) => setForm((f) => ({ ...f, score: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Açıklama</label>
            <textarea rows={2} value={form.desc} onChange={(e) => setForm((f) => ({ ...f, desc: e.target.value }))} className={`${inputCls} resize-none`} />
          </div>
          <div className="pt-3 flex justify-end gap-2 border-t border-border">
            <button type="button" onClick={() => setEditOpen(false)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">İptal</button>
            <button type="submit" className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">Güncelle</button>
          </div>
        </form>
      </Modal>

      <Modal open={lessonModalOpen} onClose={() => setLessonModalOpen(false)} title="Ders Yönetimi" icon={BookOpen} maxWidth="max-w-md">
        <div className="space-y-4 text-xs">
          <div>
            <label className={labelCls}>Yeni Ders Ekle</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newLessonName}
                onChange={(e) => setNewLessonName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddLesson();
                  }
                }}
                placeholder="Ders adı girin..."
                className={`${inputCls} flex-1`}
              />
              <button onClick={handleAddLesson} className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 text-xs font-medium rounded-full transition-colors whitespace-nowrap">Ekle</button>
            </div>
          </div>
          <div>
            <label className={labelCls}>Mevcut Dersler</label>
            <div className="flex flex-wrap gap-1.5 p-2.5 border border-border rounded-xl min-h-[60px]">
              {lessons.length === 0 && <span className="text-xs text-stone">Henüz ders eklenmemiş.</span>}
              {lessons.map((l) => (
                <span key={l} className="inline-flex items-center gap-1 bg-background border border-border px-2.5 py-1 rounded-full text-[11px] font-medium text-primary">
                  {l}
                  <button onClick={() => handleRemoveLesson(l)} className="text-bordo hover:text-bordo/70 font-bold">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <p className="text-[10px] text-stone mt-1">Bir dersi silmek için yanındaki × işaretine tıklayın.</p>
          </div>
          <div className="pt-3 flex justify-end border-t border-border">
            <button onClick={() => setLessonModalOpen(false)} className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 text-xs font-medium rounded-full transition-colors">Kapat</button>
          </div>
        </div>
      </Modal>

      <Toast message={toast} />
      {ConfirmDialog}
    </>
  );
}
