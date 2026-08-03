"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CalendarClock,
  CheckSquare,
  Edit3,
  Pencil,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  Wand2,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import Toast from "@/components/ui/Toast";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { className, getClasses, getStudents } from "@/lib/data";
import { DAYS, DERS_PROGRAMI_EVENT, getDersProgrami, type DersSlot } from "@/lib/ders-programi";
import {
  addTeacher,
  countYonetici,
  deleteTeacher,
  getTeachers,
  TEACHERS_EVENT,
  updateTeacher,
  type Teacher,
} from "@/lib/teachers";
import {
  ACCESS_LABELS,
  ALL_FEATURES,
  FEATURE_LABELS,
  generatePassword,
  ROLE_DEFAULTS,
  ROLE_LABELS,
  type AccessLevel,
  type FeatureKey,
  type SchoolRole,
} from "@/lib/permissions";
import { usePageAccess } from "@/lib/use-access";
import { useConfirm } from "@/lib/use-confirm";
import { getLessonHours, LESSON_HOURS_EVENT, type LessonHour } from "@/lib/lesson-hours";
import { getHomeworks, HOMEWORK_EVENT } from "@/lib/homeworks";
import { getWrittenExams, WRITTEN_EXAMS_EVENT } from "@/lib/written-exams";
import { getEtutler, ETUT_EVENT, type Etut, type EtutStatus } from "@/lib/etut";
import type { ClassInfo, Homework, Student, WrittenExam } from "@/lib/types";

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

const ROLE_BADGE: Record<SchoolRole, string> = {
  ogretmen: "bg-background text-secondary",
  rehber: "bg-sage text-olive",
  yonetici: "bg-amber-50 text-amber-700",
};

const emptyTeacherForm = {
  name: "",
  branch: "",
  phone: "",
  email: "",
  password: "",
  role: "ogretmen" as SchoolRole,
  classIds: [] as string[],
};

function homeworkStatus(hw: Homework): { text: string; cls: string } {
  const ids = Object.keys(hw.progress);
  const total = ids.length;
  const done = ids.filter((id) => hw.progress[id]).length;
  const doneCls = "bg-sage text-olive";
  const pendingCls = "bg-amber-50 text-amber-700";
  const lateCls = "bg-bordo/10 text-bordo";
  if (total === 0) return { text: "Öğrenci Yok", cls: pendingCls };
  if (done === total) return { text: "Tamamlandı", cls: doneCls };
  if (new Date(hw.dueDate) < new Date()) return { text: "Gecikti", cls: lateCls };
  return { text: `${done}/${total} Tamamlandı`, cls: pendingCls };
}

export default function OgretmenlerPage() {
  const acc = usePageAccess("ogretmenler");
  const { confirm, ConfirmDialog } = useConfirm();
  const router = useRouter();

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [dersProgrami, setDersProgrami] = useState<DersSlot[]>([]);
  const [lessonHours, setLessonHours] = useState<LessonHour[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [writtenExams, setWrittenExams] = useState<WrittenExam[]>([]);
  const [etutler, setEtutler] = useState<Etut[]>([]);
  const [toast, setToast] = useState("");
  const [yoneticiCount, setYoneticiCount] = useState(0);

  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [hwClassFilter, setHwClassFilter] = useState("all");
  const [writtenClassFilter, setWrittenClassFilter] = useState("all");

  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [teacherForm, setTeacherForm] = useState(emptyTeacherForm);

  // Yetkileri Düzenle modalı.
  const [overrideUserId, setOverrideUserId] = useState<string | null>(null);
  const [overrideDraft, setOverrideDraft] = useState<Partial<Record<FeatureKey, AccessLevel>>>({});

  useEffect(() => {
    async function load() {
      const [t, c, s, dp, lh, hw, we, et, yc] = await Promise.all([
        getTeachers(),
        getClasses(),
        getStudents(),
        getDersProgrami(),
        getLessonHours(),
        getHomeworks(),
        getWrittenExams(),
        getEtutler(),
        countYonetici(),
      ]);
      setTeachers(t);
      setClasses(c);
      setStudents(s);
      setDersProgrami(dp);
      setLessonHours(lh);
      setHomeworks(hw);
      setWrittenExams(we);
      setEtutler(et);
      setYoneticiCount(yc);
    }
    load();
    window.addEventListener(TEACHERS_EVENT, load);
    window.addEventListener(DERS_PROGRAMI_EVENT, load);
    window.addEventListener(LESSON_HOURS_EVENT, load);
    window.addEventListener(HOMEWORK_EVENT, load);
    window.addEventListener(WRITTEN_EXAMS_EVENT, load);
    window.addEventListener(ETUT_EVENT, load);
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    return () => {
      window.removeEventListener(TEACHERS_EVENT, load);
      window.removeEventListener(DERS_PROGRAMI_EVENT, load);
      window.removeEventListener(LESSON_HOURS_EVENT, load);
      window.removeEventListener(HOMEWORK_EVENT, load);
      window.removeEventListener(WRITTEN_EXAMS_EVENT, load);
      window.removeEventListener(ETUT_EVENT, load);
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
    };
  }, []);

  // Ders programı gibi başka sayfalardan "?teacher=<id>" ile gelindiğinde
  // ilgili öğretmenin detay görünümünü otomatik aç (bir kereye mahsus —
  // teachers listesi her yenilendiğinde tekrar tetiklenmesin diye).
  const [queryParamApplied, setQueryParamApplied] = useState(false);
  useEffect(() => {
    if (queryParamApplied || teachers.length === 0) return;
    const teacherId = new URLSearchParams(window.location.search).get("teacher");
    if (teacherId && teachers.some((t) => t.id === teacherId)) {
      setSelectedTeacherId(teacherId);
    }
    setQueryParamApplied(true);
  }, [teachers, queryParamApplied]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  }

  function lessonsFor(teacherId: string): DersSlot[] {
    return dersProgrami.filter((s) => s.teacherId === teacherId);
  }

  function classIdsFor(teacher: Teacher): string[] {
    return [...new Set([...(teacher.classIds ?? []), ...lessonsFor(teacher.id).map((s) => s.classId)])];
  }

  function homeworksFor(teacher: Teacher): Homework[] {
    if (!teacher.branch) return [];
    return homeworks.filter((hw) => hw.lesson === teacher.branch);
  }

  function writtenFor(teacher: Teacher): WrittenExam[] {
    if (!teacher.branch) return [];
    return writtenExams.filter((w) => w.lesson === teacher.branch);
  }

  function etutFor(teacherId: string): Etut[] {
    return etutler.filter((e) => e.teacherId === teacherId);
  }

  function openAddTeacher() {
    setEditingUserId(null);
    setTeacherForm({ ...emptyTeacherForm, password: generatePassword() });
    setTeacherModalOpen(true);
  }

  function openEditTeacher(t: Teacher, e?: React.MouseEvent) {
    e?.stopPropagation();
    setEditingUserId(t.id);
    setTeacherForm({
      name: t.name,
      branch: t.branch,
      phone: t.phone,
      email: t.email ?? "",
      password: "",
      role: t.role ?? "ogretmen",
      classIds: t.classIds ?? [],
    });
    setTeacherModalOpen(true);
  }

  async function submitTeacherForm(e: React.FormEvent) {
    e.preventDefault();
    const f = teacherForm;
    if (!f.name.trim() || !f.email.trim() || (editingUserId === null && !f.password.trim())) {
      alert("Lütfen Ad Soyad, E-posta ve Şifre alanlarını doldurun.");
      return;
    }
    if (f.role === "ogretmen" && !f.branch.trim()) {
      alert("Öğretmen rolü için branş girilmelidir.");
      return;
    }
    const normalizedEmail = f.email.trim().toLocaleLowerCase("tr");
    const emailTaken = teachers.some(
      (t) => t.id !== editingUserId && (t.email ?? "").toLocaleLowerCase("tr") === normalizedEmail
    );
    if (emailTaken) {
      alert("Bu e-posta adresi başka bir kullanıcıda kayıtlı.");
      return;
    }

    try {
      if (editingUserId !== null) {
        const existing = teachers.find((t) => t.id === editingUserId);
        if (existing?.role === "yonetici" && f.role !== "yonetici" && yoneticiCount <= 1) {
          alert("Sistemdeki son yöneticinin rolü değiştirilemez. Önce başka bir yönetici ekleyin.");
          return;
        }
        await updateTeacher(editingUserId, {
          name: f.name.trim(),
          branch: f.role === "ogretmen" ? f.branch.trim() : "",
          phone: f.phone.trim() || "-",
          email: f.email.trim(),
          password: f.password.trim() || undefined,
          role: f.role,
          classIds: f.role === "ogretmen" ? f.classIds : [],
        });
        showToast(`${f.name.trim()} güncellendi ✓`);
      } else {
        await addTeacher({
          name: f.name.trim(),
          branch: f.role === "ogretmen" ? f.branch.trim() : "",
          phone: f.phone.trim() || "-",
          email: f.email.trim(),
          password: f.password.trim(),
          role: f.role,
          classIds: f.role === "ogretmen" ? f.classIds : [],
        });
        showToast(`"${f.name.trim()}" eklendi ✓ — şifre: ${f.password.trim()} (bu bilgiyi kullanıcıya iletin, bir daha gösterilmeyecek)`);
      }
      setTeacherModalOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : "İşlem başarısız.");
    }
  }

  async function removeTeacher(t: Teacher, e?: React.MouseEvent) {
    e?.stopPropagation();
    if (t.role === "yonetici" && yoneticiCount <= 1) {
      alert("Sistemdeki son yönetici silinemez. Önce başka bir yönetici ekleyin.");
      return;
    }
    if (!(await confirm(`${t.name} adlı kullanıcıyı silmek istediğinize emin misiniz? Silindiğinde bu hesapla giriş yapılamaz; diğer veriler etkilenmez.`))) return;
    try {
      await deleteTeacher(t.id);
      if (selectedTeacherId === t.id) setSelectedTeacherId(null);
      showToast(`${t.name} silindi.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Silme başarısız.");
    }
  }

  async function resetPassword(t: Teacher, e?: React.MouseEvent) {
    e?.stopPropagation();
    if (!(await confirm(`${t.name} için yeni bir şifre oluşturulsun mu? Eski şifre geçersiz olur.`))) return;
    const newPassword = generatePassword();
    try {
      await updateTeacher(t.id, { password: newPassword });
      showToast(`${t.name} için yeni şifre: ${newPassword} (bu bilgiyi kullanıcıya iletin, bir daha gösterilmeyecek)`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Şifre sıfırlanamadı.");
    }
  }

  function openOverrides(t: Teacher, e?: React.MouseEvent) {
    e?.stopPropagation();
    setOverrideUserId(t.id);
    setOverrideDraft({ ...(t.overrides ?? {}) });
  }

  async function saveOverrides() {
    if (overrideUserId === null) return;
    const user = teachers.find((t) => t.id === overrideUserId);
    if (!user) return;
    const role: SchoolRole = user.role ?? "ogretmen";
    // Varsayılanla aynı seçilen değerler kaydedilmez — sadece sapmalar saklanır,
    // böylece rol varsayılanı ileride değişirse kullanıcı otomatik uyum sağlar.
    const cleaned: Partial<Record<FeatureKey, AccessLevel>> = {};
    for (const key of ALL_FEATURES) {
      const val = overrideDraft[key];
      if (val !== undefined && val !== ROLE_DEFAULTS[role][key]) cleaned[key] = val;
    }
    try {
      await updateTeacher(overrideUserId, { overrides: cleaned });
      setOverrideUserId(null);
      showToast(`${user.name} için yetkiler güncellendi ✓`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Yetkiler güncellenemedi.");
    }
  }

  const selectedTeacher = teachers.find((t) => t.id === selectedTeacherId);
  const overrideUser = overrideUserId !== null ? teachers.find((t) => t.id === overrideUserId) : undefined;
  const isFull = acc.level === "full";

  if (!acc.ready) return null;
  // Bireysel koç hesabı tek kişilik olduğu için Öğretmenler sayfası
  // (ve dolayısıyla Yetkileri Düzenle modalı) doğrudan URL ile bile
  // erişilemez olmalı.
  if (acc.level === "none" || acc.session?.accountType === "bireysel_kocluk") return <AccessDenied />;

  const inputCls = "w-full bg-card border border-border p-2.5 rounded-xl text-xs focus:outline-none focus:border-teal transition-colors";
  const labelCls = "block text-[11px] font-semibold text-secondary mb-1 uppercase tracking-wide";

  // ===== DETAY GÖRÜNÜMÜ =====
  if (selectedTeacher) {
    const teacherLessons = lessonsFor(selectedTeacher.id);
    const teacherClassIds = classIdsFor(selectedTeacher);
    const teacherClassNames = teacherClassIds.map(className).sort((a, b) => a.localeCompare(b, "tr"));
    const allHomeworks = homeworksFor(selectedTeacher);
    const allWritten = writtenFor(selectedTeacher);
    const teacherEtuts = etutFor(selectedTeacher.id);

    const filteredHomeworks = hwClassFilter === "all" ? allHomeworks : allHomeworks.filter((hw) => hw.class === hwClassFilter);
    const filteredWritten =
      writtenClassFilter === "all"
        ? allWritten
        : allWritten.filter((w) => className(students.find((s) => s.id === w.studentId)?.classId ?? "") === writtenClassFilter);

    return (
      <>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setSelectedTeacherId(null);
                router.replace("/ogretmenler");
              }}
              className="p-2.5 border border-border hover:bg-background text-secondary transition-colors rounded-xl"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-primary">{selectedTeacher.name}</h1>
              <p className="text-xs text-secondary mt-0.5">
                {selectedTeacher.branch} · {selectedTeacher.phone} · {selectedTeacher.email || "-"}
              </p>
            </div>
          </div>
          <div className="text-xs text-secondary">
            {teacherClassNames.length} sınıf · {teacherLessons.length} ders
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-card border border-border rounded-2xl shadow-soft p-3 text-center">
            <span className="text-secondary block">Ders</span>
            <span className="text-2xl font-bold text-primary">{teacherLessons.length}</span>
          </div>
          <div className="bg-card border border-border rounded-2xl shadow-soft p-3 text-center">
            <span className="text-secondary block">Sınıf</span>
            <span className="text-2xl font-bold text-primary">{teacherClassNames.length}</span>
          </div>
          <div className="bg-card border border-border rounded-2xl shadow-soft p-3 text-center">
            <span className="text-secondary block">Ödev</span>
            <span className="text-2xl font-bold text-primary">{allHomeworks.length}</span>
          </div>
          <div className="bg-card border border-border rounded-2xl shadow-soft p-3 text-center">
            <span className="text-secondary block">Etüt</span>
            <span className="text-2xl font-bold text-primary">{teacherEtuts.length}</span>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl shadow-soft p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Verdiği Dersler (Haftalık Program)
            </h2>
            <span className="text-[10px] text-secondary">{teacherLessons.length} ders</span>
          </div>
          {teacherLessons.length === 0 && (
            <p className="text-xs text-stone">Bu öğretmene henüz ders atanmamış — aşağıda boş şablon gösteriliyor.</p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-center text-[11px]">
              <thead>
                <tr className="bg-background border-b border-border text-secondary uppercase">
                  <th className="p-1.5 min-w-[70px]">Ders Saati</th>
                  {DAYS.map((d) => (
                    <th key={d} className="p-1.5">{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lessonHours.map((period) => (
                  <tr key={period.id} className="border-b border-background">
                    <td className="p-1.5 text-secondary">
                      {period.label}
                      <div className="text-[9px] text-stone">{period.start}-{period.end}</div>
                    </td>
                    {DAYS.map((day) => {
                      const slot = teacherLessons.find((s) => s.day === day && s.period === period.id);
                      return (
                        <td key={day} className="p-1.5">
                          {slot ? (
                            <div>
                              <div className="font-medium text-primary">{slot.name}</div>
                              <div className="text-[9px] text-secondary">{className(slot.classId)}</div>
                            </div>
                          ) : (
                            <span className="text-stone">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl shadow-soft p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3 flex-wrap gap-2">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <CheckSquare className="w-4 h-4" />
              Verdiği Ödevler ({allHomeworks.length})
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <label className="text-[10px] text-secondary">Sınıf:</label>
              <select value={hwClassFilter} onChange={(e) => setHwClassFilter(e.target.value)} className="bg-card border border-border px-2 py-1 text-xs focus:outline-none focus:border-teal">
                <option value="all">Tümü</option>
                {teacherClassNames.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          {filteredHomeworks.length === 0 ? (
            <p className="text-xs text-stone">Bu filtreye uygun ödev bulunamadı.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-background border-y border-border text-secondary uppercase">
                  <th className="p-2">BAŞLIK</th>
                  <th className="p-2">SINIF</th>
                  <th className="p-2">TESLİM</th>
                  <th className="p-2">DURUM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background">
                {filteredHomeworks.map((hw) => {
                  const status = homeworkStatus(hw);
                  return (
                    <tr key={hw.id} className="hover:bg-background">
                      <td className="p-2 font-medium text-primary">{hw.title}</td>
                      <td className="p-2 text-secondary">{hw.class}</td>
                      <td className="p-2 text-secondary">{new Date(hw.dueDate).toLocaleDateString("tr-TR")}</td>
                      <td className="p-2">
                        <span className={`px-2.5 py-1 text-[10px] font-semibold rounded-full ${status.cls}`}>{status.text}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-card border border-border rounded-2xl shadow-soft p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3 flex-wrap gap-2">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <Edit3 className="w-4 h-4" />
              Yazılı Notları ({allWritten.length})
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <label className="text-[10px] text-secondary">Sınıf:</label>
              <select value={writtenClassFilter} onChange={(e) => setWrittenClassFilter(e.target.value)} className="bg-card border border-border px-2 py-1 text-xs focus:outline-none focus:border-teal">
                <option value="all">Tümü</option>
                {teacherClassNames.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          {filteredWritten.length === 0 ? (
            <p className="text-xs text-stone">Bu filtreye uygun yazılı kaydı bulunamadı.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-background border-y border-border text-secondary uppercase">
                  <th className="p-2">ÖĞRENCİ</th>
                  <th className="p-2">SINIF</th>
                  <th className="p-2">TÜR</th>
                  <th className="p-2">TARİH</th>
                  <th className="p-2 text-right">NOT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background">
                {filteredWritten.map((w) => {
                  const student = students.find((s) => s.id === w.studentId);
                  const scoreColor = w.score >= 70 ? "text-olive" : w.score >= 50 ? "text-amber-700" : "text-bordo";
                  return (
                    <tr key={w.id} className="hover:bg-background">
                      <td className="p-2 font-medium text-primary">{student?.name ?? "Öğrenci"}</td>
                      <td className="p-2 text-secondary">{student ? className(student.classId) : "-"}</td>
                      <td className="p-2 text-secondary">{w.examType}</td>
                      <td className="p-2 text-secondary">{new Date(w.date).toLocaleDateString("tr-TR")}</td>
                      <td className={`p-2 font-bold text-right ${scoreColor}`}>{w.score}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="bg-card border border-border rounded-2xl shadow-soft p-4 space-y-3">
          <h2 className="text-sm font-semibold text-primary border-b border-border pb-3 flex items-center gap-2">
            <CalendarClock className="w-4 h-4" />
            Etütler ({teacherEtuts.length})
          </h2>
          {teacherEtuts.length === 0 ? (
            <p className="text-xs text-stone">Bu öğretmene ait etüt bulunamadı.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-background border-y border-border text-secondary uppercase">
                  <th className="p-2">TARİH</th>
                  <th className="p-2">SAAT</th>
                  <th className="p-2">HEDEF</th>
                  <th className="p-2">KONU</th>
                  <th className="p-2">DURUM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-background">
                {teacherEtuts.map((e) => {
                  const target =
                    e.assignType === "classes"
                      ? e.classIds.map((id) => className(id)).join(", ") || "-"
                      : e.studentIds
                          .map((id) => students.find((s) => s.id === id))
                          .filter((s): s is NonNullable<typeof s> => !!s)
                          .map((s) => `${s.name} (${className(s.classId)})`)
                          .join(", ") || "-";
                  return (
                    <tr key={e.id} className="hover:bg-background">
                      <td className="p-2 text-secondary">{new Date(e.date).toLocaleDateString("tr-TR")}</td>
                      <td className="p-2 text-secondary">{e.start} - {e.end}</td>
                      <td className="p-2 text-primary">{target}</td>
                      <td className="p-2 text-primary">{e.topic}</td>
                      <td className="p-2">
                        <span className={`px-2.5 py-1 text-[10px] font-semibold rounded-full ${STATUS_CLASS[e.status]}`}>{STATUS_LABEL[e.status]}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <Toast message={toast} className="max-w-sm" />
        {ConfirmDialog}
      </>
    );
  }

  // ===== LİSTE GÖRÜNÜMÜ =====
  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-primary tracking-tight">Öğretmenler</h1>
          <p className="text-xs text-secondary mt-0.5">Kullanıcı hesapları, roller ve yetkiler buradan yönetilir.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isFull && (
            <button onClick={openAddTeacher} className="flex items-center gap-1.5 px-4 py-2.5 sm:py-2 bg-olive text-white font-semibold hover:bg-opacity-90 text-xs rounded-full transition-colors">
              <UserPlus className="w-3.5 h-3.5" />
              <span>Yeni Kullanıcı Ekle</span>
            </button>
          )}
          <span className="text-xs text-secondary">Toplam {teachers.length} kullanıcı</span>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-background border-b border-border text-secondary uppercase">
                <th className="p-2.5">AD SOYAD</th>
                <th className="p-2.5">ROL</th>
                <th className="p-2.5">BRANŞ</th>
                <th className="p-2.5">E-POSTA</th>
                <th className="p-2.5 text-center">DERS</th>
                <th className="p-2.5 text-center">SINIF</th>
                {isFull && <th className="p-2.5 text-right">İŞLEM</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-background">
              {teachers.length === 0 && (
                <tr>
                  <td colSpan={isFull ? 7 : 6} className="p-4 text-center text-secondary">Henüz kullanıcı eklenmedi.</td>
                </tr>
              )}
              {teachers.map((t) => {
                const role: SchoolRole = t.role ?? "ogretmen";
                const lessonCount = lessonsFor(t.id).length;
                const classCount = classIdsFor(t).length;
                const hasOverrides = !!t.overrides && Object.keys(t.overrides).length > 0;
                return (
                  <tr
                    key={t.id}
                    onClick={() => {
                      setSelectedTeacherId(t.id);
                      setHwClassFilter("all");
                      setWrittenClassFilter("all");
                      router.replace(`/ogretmenler?teacher=${t.id}`);
                    }}
                    className="hover:bg-background cursor-pointer transition-colors"
                  >
                    <td className="p-2.5 font-medium text-primary">{t.name}</td>
                    <td className="p-2.5">
                      <span className={`px-2.5 py-1 text-[10px] font-semibold rounded-full ${ROLE_BADGE[role]}`}>
                        {ROLE_LABELS[role]}
                      </span>
                      {hasOverrides && (
                        <span className="ml-1 text-[9px] text-stone" title="Bu kullanıcı için özel yetki tanımlı">
                          ★
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 text-secondary">{t.branch || "-"}</td>
                    <td className="p-2.5 text-secondary">{t.email || "-"}</td>
                    <td className="p-2.5 text-primary text-center">{lessonCount}</td>
                    <td className="p-2.5 text-primary text-center">{classCount}</td>
                    {isFull && (
                      <td className="p-2.5 text-right whitespace-nowrap">
                        <button onClick={(e) => openEditTeacher(t, e)} className="text-secondary hover:text-primary p-1" title="Düzenle">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={(e) => resetPassword(t, e)} className="text-secondary hover:text-primary p-1" title="Şifreyi Sıfırla">
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={(e) => openOverrides(t, e)} className="text-secondary hover:text-primary p-1" title="Yetkileri Düzenle">
                          <Shield className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={(e) => removeTeacher(t, e)} className="text-bordo hover:text-bordo/80 p-1" title="Kullanıcıyı sil">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs border-t border-border pt-4">
        <div className="bg-card border border-border rounded-2xl shadow-soft p-3">
          <span className="text-secondary block">Toplam Öğretmen</span>
          <span className="text-2xl font-bold text-primary">{teachers.length}</span>
        </div>
        <div className="bg-card border border-border rounded-2xl shadow-soft p-3">
          <span className="text-secondary block">Toplam Ders</span>
          <span className="text-2xl font-bold text-primary">{dersProgrami.length}</span>
        </div>
        <div className="bg-card border border-border rounded-2xl shadow-soft p-3">
          <span className="text-secondary block">Toplam Ödev</span>
          <span className="text-2xl font-bold text-primary">{homeworks.length}</span>
        </div>
        <div className="bg-card border border-border rounded-2xl shadow-soft p-3">
          <span className="text-secondary block">Toplam Etüt</span>
          <span className="text-2xl font-bold text-primary">{etutler.length}</span>
        </div>
      </div>

      <Modal
        open={teacherModalOpen}
        onClose={() => setTeacherModalOpen(false)}
        title={editingUserId !== null ? "Kullanıcıyı Düzenle" : "Yeni Kullanıcı Ekle"}
        icon={UserPlus}
        maxWidth="max-w-lg"
      >
        <form onSubmit={submitTeacherForm} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Ad Soyad *</label>
              <input type="text" value={teacherForm.name} onChange={(e) => setTeacherForm((f) => ({ ...f, name: e.target.value }))} required placeholder="Örn: Ahmet Hoca" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Telefon</label>
              <input type="text" value={teacherForm.phone} onChange={(e) => setTeacherForm((f) => ({ ...f, phone: e.target.value }))} placeholder="Örn: 0532 111 22 33" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>E-posta *</label>
              <input type="email" value={teacherForm.email} onChange={(e) => setTeacherForm((f) => ({ ...f, email: e.target.value }))} required placeholder="ornek@dershane.com" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>
                Şifre {editingUserId === null && "*"}{" "}
                <span className="text-stone font-normal normal-case">
                  {editingUserId !== null ? "(boş bırakılırsa değişmez)" : "(giriş için)"}
                </span>
              </label>
              <div className="flex gap-1">
                <input type="text" value={teacherForm.password} onChange={(e) => setTeacherForm((f) => ({ ...f, password: e.target.value }))} required={editingUserId === null} className={`${inputCls} flex-1`} />
                <button
                  type="button"
                  onClick={() => setTeacherForm((f) => ({ ...f, password: generatePassword() }))}
                  title="Şifre Oluştur"
                  className="px-3 border border-border text-secondary hover:bg-background rounded-xl transition-colors"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
          <div>
            <label className={labelCls}>Rol *</label>
            <select
              value={teacherForm.role}
              onChange={(e) => setTeacherForm((f) => ({ ...f, role: e.target.value as SchoolRole }))}
              className={inputCls}
            >
              {(Object.keys(ROLE_LABELS) as SchoolRole[]).map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </div>
          {teacherForm.role === "ogretmen" && (
            <>
              <div>
                <label className={labelCls}>Branş *</label>
                <input type="text" value={teacherForm.branch} onChange={(e) => setTeacherForm((f) => ({ ...f, branch: e.target.value }))} placeholder="Örn: Matematik" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Sınıf Atamaları</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 max-h-32 overflow-y-auto p-2 border border-border rounded-xl">
                  {classes.map((c) => (
                    <label key={c.id} className="flex items-center gap-1.5 p-2 hover:bg-background cursor-pointer">
                      <input
                        type="checkbox"
                        className="w-4 h-4"
                        checked={teacherForm.classIds.includes(c.id)}
                        onChange={(e) =>
                          setTeacherForm((f) => ({
                            ...f,
                            classIds: e.target.checked ? [...f.classIds, c.id] : f.classIds.filter((id) => id !== c.id),
                          }))
                        }
                      />
                      <span>{c.name}</span>
                    </label>
                  ))}
                </div>
                <p className="text-[10px] text-stone mt-1">Öğretmen yalnızca atandığı sınıfların verilerini görür (ders programındaki dersleri de kapsama dahildir).</p>
              </div>
            </>
          )}
          <div className="pt-3 flex justify-end gap-2 border-t border-border">
            <button type="button" onClick={() => setTeacherModalOpen(false)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">İptal</button>
            <button type="submit" className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">{editingUserId !== null ? "Kaydet" : "Kullanıcı Ekle"}</button>
          </div>
        </form>
      </Modal>

      {/* Yetkileri Düzenle Modal */}
      <Modal
        open={overrideUser !== undefined}
        onClose={() => setOverrideUserId(null)}
        title={overrideUser ? `Yetkileri Düzenle — ${overrideUser.name}` : "Yetkileri Düzenle"}
        icon={Shield}
        maxWidth="max-w-lg"
      >
        {overrideUser && (
          <div className="space-y-3 text-xs">
            <p className="text-secondary">
              Rolünden gelen varsayılan yetkiler ({ROLE_LABELS[overrideUser.role ?? "ogretmen"]}) bu kullanıcıya özel
              olarak değiştirilebilir. Buradaki değişiklikler yalnızca bu kullanıcıyı etkiler.
            </p>
            <div className="border border-border rounded-xl divide-y divide-background max-h-80 overflow-y-auto">
              {ALL_FEATURES.map((key) => {
                const role: SchoolRole = overrideUser.role ?? "ogretmen";
                const defaultLevel = ROLE_DEFAULTS[role][key];
                const current = overrideDraft[key];
                const isOverridden = current !== undefined && current !== defaultLevel;
                const effective = current ?? defaultLevel;
                return (
                  <div key={key} className="flex items-center justify-between gap-3 px-2.5 py-1.5">
                    <span className="text-primary font-medium">{FEATURE_LABELS[key]}</span>
                    <div className="flex items-center gap-2">
                      {isOverridden ? (
                        <button
                          type="button"
                          onClick={() =>
                            setOverrideDraft((prev) => {
                              const next = { ...prev };
                              delete next[key];
                              return next;
                            })
                          }
                          className="text-[10px] text-stone hover:text-primary underline"
                        >
                          Sıfırla
                        </button>
                      ) : (
                        <span className="text-[10px] text-stone">(varsayılan)</span>
                      )}
                      <select
                        value={effective}
                        onChange={(e) =>
                          setOverrideDraft((prev) => {
                            const next = { ...prev };
                            const val = e.target.value as AccessLevel;
                            if (val === defaultLevel) delete next[key];
                            else next[key] = val;
                            return next;
                          })
                        }
                        className={`bg-card border px-2.5 py-1 rounded-full text-[11px] focus:outline-none focus:border-teal transition-colors ${
                          isOverridden ? "border-amber-400 bg-amber-50" : "border-border"
                        }`}
                      >
                        {(Object.keys(ACCESS_LABELS) as AccessLevel[]).map((lvl) => (
                          <option key={lvl} value={lvl}>{ACCESS_LABELS[lvl]}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-3 flex justify-between gap-2 border-t border-border">
              <button
                type="button"
                onClick={() => setOverrideDraft({})}
                className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors"
              >
                Varsayılanlara Dön
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setOverrideUserId(null)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">İptal</button>
                <button type="button" onClick={saveOverrides} className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">Kaydet</button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Toast message={toast} className="max-w-sm" />
      {ConfirmDialog}
    </>
  );
}
