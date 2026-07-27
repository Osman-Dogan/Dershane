"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CheckSquare,
  Download,
  Edit3,
  Eye,
  GraduationCap,
  KeyRound,
  LineChart as LineChartIcon,
  MessageSquare,
  NotebookTabs,
  PlusCircle,
  Trash2,
  User,
  UserCog,
  UserX,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import { LineChart } from "@/components/ui/Charts";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import { className, deleteStudent, formatDate, getAllExams, getClasses, getResultsForStudent, getStudents, ROSTER_EVENT, totalNet, updateStudent } from "@/lib/data";
import { ETUT_EVENT, getEtutlerForStudent, type Etut, type EtutStatus } from "@/lib/etut";
import { getHomeworksForStudent, HOMEWORK_EVENT, updateHomeworkProgress } from "@/lib/homeworks";
import { getKarnesForStudent, KARNE_EVENT, type KarneRecord } from "@/lib/karne";
import {
  addGorusmeNotu,
  deleteGorusmeNotu,
  getNotlarForStudent,
  GORUSME_EVENT,
  GORUSME_TYPES,
  type GorusmeNotu,
} from "@/lib/gorusme-notlari";
import {
  ALAN_SABLONLARI,
  CALISMA_PROGRAMI_EVENT,
  DAYS,
  getLatestProgramForStudent,
  getProgramsForStudent,
  type CalismaProgrami,
} from "@/lib/calisma-programi";
import { DEVAMSIZLIK_EVENT, getDevamsizlikForStudent, type DevamsizlikKaydi } from "@/lib/devamsizlik";
import { getTeachers, type Teacher } from "@/lib/teachers";
import { canEdit, generatePassword, getAccess, type AccessLevel } from "@/lib/permissions";
import { createStudentAccount, removeStudentAccount, updateStudentAccount } from "@/lib/student-accounts";
import { usePageAccess } from "@/lib/use-access";
import { useConfirm } from "@/lib/use-confirm";
import Toast from "@/components/ui/Toast";
import { topicPillClass } from "@/lib/topic-performance";
import { getWrittenExamsForStudent, WRITTEN_EXAMS_EVENT } from "@/lib/written-exams";
import type { ClassInfo, Exam, ExamResult, Homework, Student, WrittenExam } from "@/lib/types";

const ETUT_STATUS_LABEL: Record<EtutStatus, string> = {
  planlandi: "Planlandı",
  yapildi: "Yapıldı",
  iptal: "İptal",
  ertelendi: "Ertelendi",
};
const ETUT_STATUS_CLASS: Record<EtutStatus, string> = {
  planlandi: "bg-blue-50 text-blue-700 border-blue-200",
  yapildi: "bg-green-50 text-green-700 border-green-200",
  iptal: "bg-red-50 text-red-700 border-red-200",
  ertelendi: "bg-amber-50 text-amber-700 border-amber-200",
};

type DersKey = "turkce" | "matematik" | "sosyal" | "fen";

// TYT'de ders başına soru sayısı sabittir (Türkçe/Mat.40, Sosyal/Fen 20) —
// bu yüzden ders bazlı başarı %'si için gerçekçi bir üst sınır olarak
// kullanılabilir. AYT alan bazında değiştiği için tek bir model yerine aynı
// sınırlar en iyi tahmin olarak kullanılıyor (veri modelinde alan ayrımı yok).
const DERS_LIST: { key: DersKey; label: string; max: number }[] = [
  { key: "turkce", label: "Türkçe", max: 40 },
  { key: "matematik", label: "Matematik", max: 40 },
  { key: "sosyal", label: "Sosyal Bilimler", max: 20 },
  { key: "fen", label: "Fen Bilimleri", max: 20 },
];

function formatProgramWeekLabel(weekStart: string): string {
  const [y, m, d] = weekStart.split("-").map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = (dt: Date) => `${String(dt.getDate()).padStart(2, "0")}.${String(dt.getMonth() + 1).padStart(2, "0")}`;
  return `${fmt(start)} - ${fmt(end)}`;
}

function classifyDers(dersName: string): DersKey {
  const n = dersName.toLocaleLowerCase("tr");
  if (n.includes("türkçe") || n.includes("turkce") || n.includes("edebiyat")) return "turkce";
  if (n.includes("matemat") || n.includes("geometri")) return "matematik";
  if (n.includes("fizik") || n.includes("kimya") || n.includes("biyoloji") || n.includes("fen")) return "fen";
  return "sosyal";
}

function homeworkStatusForStudent(hw: Homework, studentId: string) {
  const done = !!hw.progress[studentId];
  if (done) {
    return { badge: "Tamamlandı", badgeCls: "bg-green-50 text-green-700 border-green-200", noteCls: "text-green-600", note: `Tamamlandı (${formatDate(hw.dueDate)})`, done: true, late: false };
  }
  const late = new Date(hw.dueDate) < new Date();
  if (late) {
    return { badge: "Gecikti", badgeCls: "bg-red-50 text-red-700 border-red-200", noteCls: "text-red-600", note: `Gecikti (Son: ${formatDate(hw.dueDate)})`, done: false, late: true };
  }
  return { badge: "Devam Ediyor", badgeCls: "bg-amber-50 text-amber-700 border-amber-200", noteCls: "text-amber-600", note: `Son Teslim: ${formatDate(hw.dueDate)}`, done: false, late: false };
}

export default function OgrenciPage() {
  const acc = usePageAccess("ogrenciProfil");
  const { confirm, ConfirmDialog } = useConfirm();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const studentId = params.id;

  const [chartType, setChartType] = useState<"TYT" | "AYT">("TYT");
  const [results, setResults] = useState<ExamResult[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [writtenExams, setWrittenExams] = useState<WrittenExam[]>([]);
  const [karneRecords, setKarneRecords] = useState<KarneRecord[]>([]);
  const [etutler, setEtutler] = useState<Etut[]>([]);
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [student, setStudent] = useState<Student | undefined>(undefined);
  const [editOpen, setEditOpen] = useState(false);
  const emptyEditForm = { name: "", classId: "", schoolNo: "", tc: "", tel: "", veli: "", veliTel: "", email: "", address: "", alan: "" };
  const [editForm, setEditForm] = useState(emptyEditForm);
  const [toast, setToast] = useState("");

  const [examsModalOpen, setExamsModalOpen] = useState(false);
  const [writtenModalOpen, setWrittenModalOpen] = useState(false);
  const [homeworkModalOpen, setHomeworkModalOpen] = useState(false);
  const [etutModalOpen, setEtutModalOpen] = useState(false);
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [devamsizlikModalOpen, setDevamsizlikModalOpen] = useState(false);

  const [devamsizliklar, setDevamsizliklar] = useState<DevamsizlikKaydi[]>([]);
  const [notes, setNotes] = useState<GorusmeNotu[]>([]);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [latestProgram, setLatestProgram] = useState<CalismaProgrami | null>(null);
  const [programHistory, setProgramHistory] = useState<CalismaProgrami[]>([]);
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [programPreview, setProgramPreview] = useState<CalismaProgrami | null>(null);
  const emptyNoteForm = { type: GORUSME_TYPES[0], date: new Date().toISOString().split("T")[0], text: "" };
  const [noteForm, setNoteForm] = useState(emptyNoteForm);

  const [notesLevel, setNotesLevel] = useState<AccessLevel>("none");
  const [canToggleHomework, setCanToggleHomework] = useState(false);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountForm, setAccountForm] = useState({ email: "", password: "" });
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState({ email: "", password: "" });

  useEffect(() => {
    Promise.all([getAccess("gorusmeNotlari"), getAccess("odevler")]).then(([notes, odevler]) => {
      setNotesLevel(notes);
      setCanToggleHomework(canEdit(odevler));
    });
  }, []);

  useEffect(() => {
    async function load() {
      const [studentsList, allExams, allClasses, allTeachers, studentResults, studentWritten, studentHomeworks, studentDevamsizlik, studentNotes, studentKarnes, studentLatestProgram, studentProgramHistory] = await Promise.all([
        getStudents(),
        getAllExams(),
        getClasses(),
        getTeachers(),
        getResultsForStudent(studentId),
        getWrittenExamsForStudent(studentId),
        getHomeworksForStudent(studentId),
        getDevamsizlikForStudent(studentId),
        getNotlarForStudent(studentId),
        getKarnesForStudent(studentId),
        getLatestProgramForStudent(studentId),
        getProgramsForStudent(studentId),
      ]);
      const s = studentsList.find((st) => st.id === studentId);
      setResults(studentResults);
      setExams(allExams);
      setClasses(allClasses);
      setTeachers(allTeachers);
      setWrittenExams(studentWritten);
      setStudent(s);
      setKarneRecords(studentKarnes);
      setEtutler(s ? await getEtutlerForStudent(studentId, s.classId) : []);
      setHomeworks(studentHomeworks);
      setNotes(studentNotes);
      setDevamsizliklar(studentDevamsizlik);
      setLatestProgram(studentLatestProgram);
      setProgramHistory(studentProgramHistory);
    }
    load();
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    window.addEventListener(WRITTEN_EXAMS_EVENT, load);
    window.addEventListener(ROSTER_EVENT, load);
    window.addEventListener(KARNE_EVENT, load);
    window.addEventListener(ETUT_EVENT, load);
    window.addEventListener(HOMEWORK_EVENT, load);
    window.addEventListener(GORUSME_EVENT, load);
    window.addEventListener(DEVAMSIZLIK_EVENT, load);
    window.addEventListener(CALISMA_PROGRAMI_EVENT, load);
    return () => {
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
      window.removeEventListener(WRITTEN_EXAMS_EVENT, load);
      window.removeEventListener(ROSTER_EVENT, load);
      window.removeEventListener(KARNE_EVENT, load);
      window.removeEventListener(ETUT_EVENT, load);
      window.removeEventListener(HOMEWORK_EVENT, load);
      window.removeEventListener(GORUSME_EVENT, load);
      window.removeEventListener(DEVAMSIZLIK_EVENT, load);
      window.removeEventListener(CALISMA_PROGRAMI_EVENT, load);
    };
  }, [studentId]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  async function toggleHomework(hw: Homework, checked: boolean) {
    await updateHomeworkProgress(hw.id, { ...hw.progress, [studentId]: checked });
  }

  async function submitNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteForm.text.trim()) {
      alert("Lütfen görüşme notunu yazın.");
      return;
    }
    await addGorusmeNotu({
      studentId,
      date: noteForm.date,
      type: noteForm.type,
      text: noteForm.text.trim(),
      createdBy: acc.userId ?? undefined,
      createdByName: acc.session?.name ?? "Kullanıcı",
    });
    setNoteModalOpen(false);
    setNoteForm(emptyNoteForm);
    showToast("Görüşme notu eklendi ✓");
  }

  async function removeNote(n: GorusmeNotu) {
    if (!(await confirm("Bu görüşme notunu silmek istediğinize emin misiniz?"))) return;
    await deleteGorusmeNotu(n.id);
    showToast("Görüşme notu silindi.");
  }

  function openEdit() {
    if (!student) return;
    setEditForm({
      name: student.name,
      classId: String(student.classId),
      schoolNo: student.schoolNo,
      tc: student.tc,
      tel: student.tel,
      veli: student.veli,
      veliTel: student.veliTel,
      email: student.email,
      address: student.address,
      alan: student.alan ?? "",
    });
    setEditOpen(true);
  }

  function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!student) return;
    const f = editForm;
    if (!f.name.trim() || !f.classId || !f.schoolNo.trim() || !f.tc.trim() || !f.tel.trim() || !f.veli.trim() || !f.veliTel.trim()) {
      alert("Lütfen tüm zorunlu alanları doldurun.");
      return;
    }
    updateStudent(student.id, {
      name: f.name.trim(),
      classId: f.classId,
      schoolNo: f.schoolNo.trim(),
      tc: f.tc.trim(),
      tel: f.tel.trim(),
      veli: f.veli.trim(),
      veliTel: f.veliTel.trim(),
      email: f.email.trim() || "-",
      address: f.address.trim() || "-",
      alan: (f.alan || undefined) as Student["alan"],
    });
    setEditOpen(false);
    showToast("Öğrenci bilgileri güncellendi ✓");
  }

  async function handleDelete() {
    if (!student) return;
    if (!(await confirm(`${student.name} adlı öğrenciyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`))) return;
    deleteStudent(student.id);
    router.push("/siniflar");
  }

  function openAccountModal() {
    if (!student) return;
    setAccountForm({ email: student.email && student.email !== "-" ? student.email : "", password: generatePassword() });
    setAccountModalOpen(true);
  }

  async function submitAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!student) return;
    if (!accountForm.email.trim() || !accountForm.password.trim()) {
      alert("Lütfen e-posta ve şifre alanlarını doldurun.");
      return;
    }
    try {
      await createStudentAccount(student.id, accountForm.email.trim(), accountForm.password.trim());
      setAccountModalOpen(false);
      showToast(`Hesap oluşturuldu ✓ — şifre: ${accountForm.password.trim()} (bu bilgiyi öğrenciye iletin, bir daha gösterilmeyecek)`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Hesap oluşturulamadı.");
    }
  }

  function openAccountSettings() {
    if (!student) return;
    setSettingsForm({ email: student.email && student.email !== "-" ? student.email : "", password: "" });
    setSettingsModalOpen(true);
  }

  async function submitAccountSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!student) return;
    const emailChanged = settingsForm.email.trim() && settingsForm.email.trim() !== student.email;
    const newPassword = settingsForm.password.trim();
    if (!emailChanged && !newPassword) {
      alert("Değiştirmek için e-postayı güncelleyin veya yeni bir şifre girin.");
      return;
    }
    try {
      await updateStudentAccount(student.id, {
        email: emailChanged ? settingsForm.email.trim() : undefined,
        password: newPassword || undefined,
      });
      setSettingsModalOpen(false);
      showToast(
        newPassword
          ? `Hesap güncellendi ✓ — yeni şifre: ${newPassword} (bu bilgiyi öğrenciye iletin, bir daha gösterilmeyecek)`
          : "Hesap güncellendi ✓"
      );
    } catch (err) {
      alert(err instanceof Error ? err.message : "Hesap güncellenemedi.");
    }
  }

  async function handleRemoveAccount() {
    if (!student) return;
    if (!(await confirm(`${student.name} adlı öğrencinin panel hesabını kaldırmak istediğinize emin misiniz? Öğrenci kaydının kendisi silinmez, sadece giriş yapamaz hale gelir.`))) return;
    try {
      await removeStudentAccount(student.id);
      setSettingsModalOpen(false);
      showToast("Hesap kaldırıldı.");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Hesap kaldırılamadı.");
    }
  }

  const examRows = useMemo(() => {
    return results
      .map((r) => {
        const exam = exams.find((e) => e.id === r.examId);
        if (!exam) return null;
        return { exam, result: r, total: totalNet(r) };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.exam.date.localeCompare(a.exam.date));
  }, [results, exams]);

  function statsFor(type: "TYT" | "AYT") {
    const rows = examRows.filter((r) => r.exam.type === type).slice().sort((a, b) => a.exam.date.localeCompare(b.exam.date));
    if (rows.length === 0) return { avg: null as number | null, trend: null as number | null };
    const avg = Math.round((rows.reduce((s, r) => s + r.total, 0) / rows.length) * 10) / 10;
    const trend = rows.length >= 2 ? Math.round((rows[rows.length - 1].total - rows[rows.length - 2].total) * 10) / 10 : null;
    return { avg, trend };
  }
  const tytStats = useMemo(() => statsFor("TYT"), [examRows]);
  const aytStats = useMemo(() => statsFor("AYT"), [examRows]);

  const chartExamRows = useMemo(
    () => examRows.filter((r) => r.exam.type === chartType).slice().sort((a, b) => a.exam.date.localeCompare(b.exam.date)),
    [examRows, chartType]
  );

  const subjectRows = useMemo(() => {
    const filtered = examRows.filter((r) => r.exam.type === chartType);
    const examIds = new Set(filtered.map((r) => r.exam.id));
    const relevantKarnes = karneRecords.filter((k) => examIds.has(k.examId));

    return DERS_LIST.map((d) => {
      const values = filtered.map((r) => r.result[d.key]);
      const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;
      const pct = avg !== null ? Math.min(100, Math.round((avg / d.max) * 100)) : null;

      const topicMap = new Map<string, { sum: number; count: number }>();
      for (const k of relevantKarnes) {
        for (const t of k.topics) {
          if (classifyDers(t.ders) !== d.key) continue;
          const cur = topicMap.get(t.konu) ?? { sum: 0, count: 0 };
          cur.sum += t.basari;
          cur.count += 1;
          topicMap.set(t.konu, cur);
        }
      }
      const topics = [...topicMap.entries()].map(([konu, v]) => ({ konu, basari: Math.round(v.sum / v.count) }));

      return { key: d.key, label: d.label, avg, pct, topics };
    });
  }, [examRows, chartType, karneRecords]);

  const sortedWrittenExams = useMemo(
    () => [...writtenExams].sort((a, b) => b.date.localeCompare(a.date)),
    [writtenExams]
  );

  const writtenAverage =
    writtenExams.length > 0
      ? Math.round((writtenExams.reduce((sum, w) => sum + w.score, 0) / writtenExams.length) * 10) / 10
      : null;

  const sortedHomeworks = useMemo(
    () => [...homeworks].sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [homeworks]
  );
  const homeworkDoneCount = homeworks.filter((h) => h.progress[studentId]).length;
  const homeworkCompletionPct = homeworks.length > 0 ? Math.round((homeworkDoneCount / homeworks.length) * 100) : null;

  const sortedEtutler = useMemo(() => [...etutler].sort((a, b) => b.date.localeCompare(a.date)), [etutler]);

  async function downloadStudentReport() {
    if (!student) return;
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: `${student.name} — Öğrenci Raporu`,
      subtitle: `${className(student.classId)} — Okul No: ${student.schoolNo}`,
      meta: [
        { label: "Sınav Sayısı", value: String(examRows.length) },
        { label: "Yazılı Sayısı", value: String(writtenExams.length) },
        { label: "Yazılı Ortalaması", value: writtenAverage !== null ? String(writtenAverage) : "-" },
      ],
      sections: [
        {
          heading: "Katıldığı Sınavlar",
          columns: ["Sınav Adı", "Tür", "Tarih", "Türkçe", "Matematik", "Sosyal", "Fen", "Toplam"],
          rows: examRows.map(({ exam, result, total }) => [
            exam.name,
            exam.type,
            formatDate(exam.date),
            String(result.turkce),
            String(result.matematik),
            String(result.sosyal),
            String(result.fen),
            String(total.toFixed(2)),
          ]),
        },
        {
          heading: `Ders Bazlı Başarı (${chartType})`,
          columns: ["Ders", "Başarı", "Konular"],
          rows: subjectRows.map((s) => [
            s.label,
            s.avg !== null ? `%${s.pct} Başarı (${s.avg.toFixed(2)} Net)` : "Sonuç yok",
            s.topics.map((t) => `${t.konu} (%${t.basari})`).join(", ") || "-",
          ]),
        },
        {
          heading: "Yazılı Notları",
          columns: ["Ders", "Yazılı Türü", "Tarih", "Not"],
          rows: sortedWrittenExams.map((w) => [w.lesson, w.examType, formatDate(w.date), String(w.score)]),
        },
      ],
      filename: `${student.name.replace(/\s+/g, "-")}-ogrenci-raporu.pdf`,
    });
  }

  // Görüşme notları erişimi ayrı bir feature — kendi kapsamı/düzenlemesiyle.
  const canAddNote = canEdit(notesLevel) && (notesLevel === "full" || (acc.userId !== null && acc.scopedStudentIds.has(studentId)));

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;
  // "own": kapsam dışı öğrencinin profili direkt URL ile de açılamaz.
  if (acc.isOwn && !acc.scopedStudentIds.has(studentId)) return <AccessDenied />;

  if (!student) {
    return (
      <div className="text-sm text-slate-600">
        Öğrenci bulunamadı.{" "}
        <Link href="/siniflar" className="underline">Sınıflar sayfasına dön</Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={`/siniflar?class=${student.classId}`}
            className="p-2.5 -m-1 border border-slate-300 hover:bg-slate-100 text-slate-600 transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{student.name}</h1>
              <span className="bg-slate-100 border border-slate-200 text-slate-700 text-xs px-2 py-0.5 font-mono font-semibold">
                {className(student.classId)}
              </span>
              <span className="text-xs text-slate-400 font-mono">#{student.schoolNo}</span>
              {student.alan && (
                <span className="bg-slate-900 text-white text-[10px] px-2 py-0.5 font-mono font-bold uppercase">{student.alan}</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {acc.level === "full" && (
            <>
              <button
                onClick={openEdit}
                className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Düzenle</span>
              </button>
              <button
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 border border-red-200 bg-white hover:bg-red-50 font-medium text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sil</span>
              </button>
              {student.hasAccount ? (
                <button
                  onClick={openAccountSettings}
                  className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
                >
                  <UserCog className="w-3.5 h-3.5" />
                  <span>Giriş Bilgilerini Düzenle</span>
                </button>
              ) : (
                <button
                  onClick={openAccountModal}
                  className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
                >
                  <UserCog className="w-3.5 h-3.5" />
                  <span>Hesap Oluştur</span>
                </button>
              )}
            </>
          )}
          <button
            onClick={downloadStudentReport}
            className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Rapor İndir</span>
          </button>
          {canAddNote && (
            <button
              onClick={() => { setNoteForm(emptyNoteForm); setNoteModalOpen(true); }}
              className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Görüşme Notu Ekle</span>
            </button>
          )}
          {canToggleHomework && (
            <Link href="/odevler" className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 bg-slate-900 text-white font-medium hover:bg-slate-800">
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Ödev Ata</span>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div className="bg-white border border-slate-200 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">TYT Net Ortalaması</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900">{tytStats.avg !== null ? tytStats.avg.toFixed(1) : "-"}</span>
            {tytStats.trend !== null && (
              <span className={`font-mono text-[11px] font-semibold ${tytStats.trend >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                {tytStats.trend >= 0 ? "▲" : "▼"} {tytStats.trend >= 0 ? "+" : ""}{tytStats.trend.toFixed(1)}
              </span>
            )}
          </div>
        </div>
        <div className="bg-white border border-slate-200 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">AYT Net Ortalaması</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900">{aytStats.avg !== null ? aytStats.avg.toFixed(1) : "-"}</span>
            {aytStats.trend !== null && (
              <span className={`font-mono text-[11px] font-semibold ${aytStats.trend >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                {aytStats.trend >= 0 ? "▲" : "▼"} {aytStats.trend >= 0 ? "+" : ""}{aytStats.trend.toFixed(1)}
              </span>
            )}
          </div>
        </div>
        <div className="bg-white border border-slate-200 p-4 space-y-1">
          <span className="text-slate-500 font-medium block">Ödev Tamamlama Oranı</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900">{homeworkCompletionPct !== null ? `%${homeworkCompletionPct}` : "-"}</span>
            <span className="text-slate-500 font-mono text-[11px]">{homeworks.length > 0 ? `${homeworkDoneCount}/${homeworks.length}` : ""}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <LineChartIcon className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Net Gelişim Grafiği</h2>
              </div>
              <div className="flex bg-slate-100 p-0.5 border border-slate-200 text-[10px] font-mono">
                <button
                  onClick={() => setChartType("TYT")}
                  className={chartType === "TYT" ? "px-2.5 py-1 bg-slate-900 text-white font-bold" : "px-2.5 py-1 text-slate-600 hover:text-slate-900"}
                >
                  TYT
                </button>
                <button
                  onClick={() => setChartType("AYT")}
                  className={chartType === "AYT" ? "px-2.5 py-1 bg-slate-900 text-white font-bold" : "px-2.5 py-1 text-slate-600 hover:text-slate-900"}
                >
                  AYT
                </button>
              </div>
            </div>
            <div className="h-56">
              {chartExamRows.length > 0 ? (
                <LineChart
                  labels={chartExamRows.map((r) => r.exam.name)}
                  values={chartExamRows.map((r) => r.total)}
                  color={chartType === "TYT" ? "#0f172a" : "#64748b"}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  Bu türde henüz sınav sonucu yok.
                </div>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Ders Bazlı Başarı & Konular</h2>
                <span className="bg-slate-100 border border-slate-200 text-slate-600 text-[10px] px-1.5 py-0.5 font-mono font-bold">{chartType}</span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono">Zayıf Konu Eşiği: &lt;%50</span>
            </div>

            <div className="space-y-4 text-xs">
              {subjectRows.map((s) => (
                <div key={s.key}>
                  <div className="flex justify-between font-medium mb-1">
                    <span className="text-slate-900 font-semibold">{s.label}</span>
                    <span className="font-mono text-slate-600">
                      {s.avg !== null ? `%${s.pct} Başarı (${s.avg.toFixed(2)} Net)` : "Sonuç yok"}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-200 border border-slate-300">
                    <div className="h-full bg-slate-900 transition-[width] duration-300 ease-out" style={{ width: `${s.pct ?? 0}%` }}></div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5 text-[11px]">
                    {s.topics.length === 0 && (
                      <span className="text-slate-400 italic">Konu bazlı veri yok (karne yüklenmedi)</span>
                    )}
                    {s.topics.map((t) => (
                      <span
                        key={t.konu}
                        className={`px-1.5 py-0.5 border font-mono ${topicPillClass(t.basari)}`}
                      >
                        {t.konu} <span className="opacity-70">%{t.basari}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Katıldığı Sınavlar</h2>
              </div>
              <button onClick={() => setExamsModalOpen(true)} className="text-xs text-slate-600 underline hover:text-slate-900">Tümünü Gör</button>
            </div>

            <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[480px]">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 font-mono text-slate-500">
                  <th className="p-2">SINAV ADI</th>
                  <th className="p-2">TÜR</th>
                  <th className="p-2">TARİH</th>
                  <th className="p-2">TR / MAT / SOS / FEN</th>
                  <th className="p-2 text-right">TOPLAM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {examRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-slate-500 font-sans">Sınav sonucu bulunamadı.</td>
                  </tr>
                )}
                {examRows.slice(0, 3).map(({ exam, result, total }) => (
                  <tr key={exam.id} className="hover:bg-slate-50">
                    <td className="p-2">
                      <Link href={`/sinavlar/${exam.id}`} className="font-sans font-medium text-slate-900 hover:underline">
                        {exam.name}
                      </Link>
                    </td>
                    <td className="p-2">
                      <span className="bg-slate-100 border border-slate-200 px-1 py-0.5 text-slate-700">{exam.type}</span>
                    </td>
                    <td className="p-2 text-slate-500">{formatDate(exam.date)}</td>
                    <td className="p-2 text-slate-600">
                      {result.turkce} / {result.matematik} / {result.sosyal} / {result.fen}
                    </td>
                    <td className="p-2 font-bold text-right text-slate-900">{total.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            {examRows.length > 3 && (
              <div className="text-[10px] text-slate-400 text-center pt-1">+{examRows.length - 3} sınav daha</div>
            )}
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Yazılı Notları</h2>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-slate-500">
                <span>
                  Ortalama: <strong className="text-slate-900 font-mono">{writtenAverage ?? "-"}</strong>
                </span>
                <button onClick={() => setWrittenModalOpen(true)} className="text-slate-600 underline hover:text-slate-900">
                  Tümünü Gör
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[380px]">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 font-mono text-slate-500">
                  <th className="p-2">DERS</th>
                  <th className="p-2">YAZILI TÜRÜ</th>
                  <th className="p-2">TARİH</th>
                  <th className="p-2 text-right">NOT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedWrittenExams.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-slate-500">Yazılı kaydı bulunamadı.</td>
                  </tr>
                )}
                {sortedWrittenExams.slice(0, 3).map((w) => {
                  const scoreColor = w.score >= 70 ? "text-emerald-600" : w.score >= 50 ? "text-amber-600" : "text-red-600";
                  return (
                    <tr key={w.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-2 text-slate-700">{w.lesson}</td>
                      <td className="p-2 text-slate-600">{w.examType}</td>
                      <td className="p-2 text-slate-600 font-mono">{formatDate(w.date)}</td>
                      <td className={`p-2 font-mono font-bold text-right ${scoreColor}`}>{w.score}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
            {sortedWrittenExams.length > 3 && (
              <div className="text-[10px] text-slate-400 text-center pt-1">+{sortedWrittenExams.length - 3} yazılı daha</div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Aktif Ödevler</h2>
              </div>
              <button onClick={() => setHomeworkModalOpen(true)} className="text-[10px] text-slate-600 underline hover:text-slate-900">Tümünü Gör</button>
            </div>

            <div className="space-y-2 text-xs pr-1 max-h-72 overflow-y-auto scroll-area">
              {sortedHomeworks.length === 0 && (
                <p className="text-xs text-slate-400 italic">Ödev bulunamadı.</p>
              )}
              {sortedHomeworks.slice(0, 4).map((hw) => {
                const status = homeworkStatusForStudent(hw, studentId);
                return (
                  <div
                    key={hw.id}
                    className={`flex items-start gap-2 p-2 border ${status.late ? "border-red-200 bg-red-50/30" : "border-slate-200 bg-white"}`}
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-slate-900 transition-transform active:scale-90 duration-150"
                      checked={status.done}
                      disabled={!canToggleHomework}
                      onChange={(e) => toggleHomework(hw, e.target.checked)}
                    />
                    <div className="flex-1">
                      <div className={`font-medium ${status.done ? "line-through text-slate-400" : "text-slate-900"}`}>{hw.title}</div>
                      <div className={`text-[10px] font-semibold ${status.noteCls}`}>{status.note}</div>
                    </div>
                    <span className={`border text-[10px] px-1 font-mono shrink-0 ${status.badgeCls}`}>{status.badge}</span>
                  </div>
                );
              })}
            </div>
            {sortedHomeworks.length > 4 && (
              <div className="text-[10px] text-slate-400 text-center pt-1">+{sortedHomeworks.length - 4} ödev daha</div>
            )}
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Etütler</h2>
              </div>
              <button onClick={() => setEtutModalOpen(true)} className="text-[10px] text-slate-600 underline hover:text-slate-900">Tümünü Gör</button>
            </div>

            <div className="space-y-2 text-xs pr-1 max-h-72 overflow-y-auto scroll-area">
              {sortedEtutler.length === 0 && (
                <p className="text-xs text-slate-400 italic">Etüt kaydı bulunamadı.</p>
              )}
              {sortedEtutler.slice(0, 3).map((e) => {
                const teacher = teachers.find((t) => t.id === e.teacherId);
                return (
                  <div key={e.id} className="p-2 border border-slate-200 bg-white space-y-0.5">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-medium text-slate-900 text-[11px]">{e.lesson}</span>
                        <span className="text-[10px] text-slate-500 ml-1">{e.topic}</span>
                      </div>
                      <span className={`text-[9px] font-mono font-bold uppercase border px-1 ${ETUT_STATUS_CLASS[e.status]}`}>
                        {ETUT_STATUS_LABEL[e.status]}
                      </span>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500">
                      <span>{formatDate(e.date)} {e.start}-{e.end}</span>
                      <span>{teacher?.name ?? "-"}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            {sortedEtutler.length > 3 && (
              <div className="text-[10px] text-slate-400 text-center pt-1">+{sortedEtutler.length - 3} etüt daha</div>
            )}
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Görüşme Notları</h2>
              </div>
              <button onClick={() => setNotesModalOpen(true)} className="text-[10px] text-slate-600 underline hover:text-slate-900">Tümünü Gör</button>
            </div>

            <div className="space-y-2 text-xs pr-1 max-h-72 overflow-y-auto scroll-area">
              {notes.length === 0 && (
                <p className="text-slate-400 text-center py-3">Henüz görüşme notu eklenmemiş.</p>
              )}
              {notes.slice(0, 3).map((n) => (
                <div key={n.id} className="p-2.5 bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                    <span>{formatDate(n.date)} — {n.type}</span>
                    <span>{n.createdByName}</span>
                  </div>
                  <p className="text-slate-800">{n.text}</p>
                </div>
              ))}
            </div>
            {notes.length > 3 && (
              <div className="text-[10px] text-slate-400 text-center pt-1">+{notes.length - 3} not daha</div>
            )}
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5">
                <NotebookTabs className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Çalışma Programı</h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {latestProgram && (
                  <button
                    onClick={() => setProgramPreview(latestProgram)}
                    className="flex items-center gap-1 text-[10px] text-slate-600 hover:text-slate-900"
                  >
                    <Eye className="w-3 h-3" />
                    Görüntüle
                  </button>
                )}
                <button onClick={() => setProgramModalOpen(true)} className="text-[10px] text-slate-600 underline hover:text-slate-900">Tümünü Gör</button>
              </div>
            </div>

            {latestProgram ? (
              <div className="text-xs text-slate-700 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Son Hafta:</span>
                  <span className="font-mono font-bold text-slate-900">{formatProgramWeekLabel(latestProgram.weekStart)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Görev Sayısı:</span>
                  <span className="font-mono text-slate-900">{Object.keys(latestProgram.cells).length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Toplam Program:</span>
                  <span className="font-mono text-slate-900">{programHistory.length} hafta</span>
                </div>
              </div>
            ) : (
              <p className="text-slate-400 text-center py-3">Henüz çalışma programı oluşturulmadı.</p>
            )}
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5">
                <UserX className="w-4 h-4 text-red-600" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Devamsızlık</h2>
              </div>
              <button onClick={() => setDevamsizlikModalOpen(true)} className="text-[10px] text-slate-600 underline hover:text-slate-900">Tümünü Gör</button>
            </div>

            <div className="space-y-1.5 text-xs">
              {devamsizliklar.length === 0 && (
                <p className="text-slate-400 text-center py-3">Devamsızlık kaydı bulunmuyor.</p>
              )}
              {devamsizliklar.slice(0, 3).map((d) => (
                <div key={d.id} className="flex items-center justify-between border-b border-slate-100 py-1 last:border-0">
                  <span className="font-medium text-slate-900">{d.lesson}</span>
                  <span className="font-mono text-[10px] text-slate-500">{formatDate(d.date)}</span>
                </div>
              ))}
            </div>
            {devamsizliklar.length > 3 && (
              <div className="text-[10px] text-slate-400 text-center pt-1">+{devamsizliklar.length - 3} kayıt daha</div>
            )}
          </div>

          <div className="bg-white border border-slate-200 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <User className="w-4 h-4 text-slate-700" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Veli & İletişim Bilgileri</h2>
            </div>

            <div className="space-y-2 pt-1 text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">TC Kimlik No:</span>
                <span className="font-mono">{student.tc}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Veli Adı:</span>
                <span className="font-medium">{student.veli}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Veli Telefon:</span>
                <span className="font-mono">{student.veliTel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Öğrenci Telefon:</span>
                <span className="font-mono">{student.tel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">E-Posta:</span>
                <span className="font-mono text-[11px]">{student.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Adres:</span>
                <span className="text-slate-600">{student.address}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Öğrenci Bilgilerini Düzenle" icon={Edit3}>
        <form onSubmit={submitEdit} className="space-y-3 text-xs">
          {[
            { key: "name", label: "Ad Soyad *", placeholder: "Örn: Ahmet Yılmaz" },
            { key: "schoolNo", label: "Okul Numarası *", placeholder: "Örn: 1042" },
            { key: "tc", label: "TC Kimlik No *", placeholder: "11 haneli TC", pattern: "[0-9]{11}", maxLength: 11 },
            { key: "tel", label: "Telefon No *", placeholder: "Örn: 0532 410 42 11" },
            { key: "veli", label: "Veli Adı *", placeholder: "Örn: Mehmet Yılmaz (Baba)" },
            { key: "veliTel", label: "Veli Telefonu *", placeholder: "Örn: 0532 111 22 33" },
            { key: "email", label: "E-posta", placeholder: "örn: ahmet@gmail.com" },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-slate-700 font-medium mb-1">{f.label}</label>
              <input
                // "email" tipi kullanılmıyor: bu formda öğrencinin e-postası
                // ayarlanmamışsa "-" sentinel değeriyle dolduruluyor (bkz.
                // openEdit), ve tarayıcının yerleşik e-posta doğrulaması
                // "-" için sessizce formu engelliyordu (hiç hata göstermeden
                // Kaydet'e basınca hiçbir şey olmuyordu).
                type="text"
                value={editForm[f.key as keyof typeof editForm]}
                onChange={(e) => setEditForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                required={f.label.includes("*")}
                placeholder={f.placeholder}
                pattern={f.pattern}
                maxLength={f.maxLength}
                className="w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
              />
            </div>
          ))}
          <div>
            <label className="block text-slate-700 font-medium mb-1">Sınıf *</label>
            <select
              value={editForm.classId}
              onChange={(e) => setEditForm((prev) => ({ ...prev, classId: e.target.value }))}
              required
              className="w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
            >
              <option value="">Sınıf Seçin</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-700 font-medium mb-1">Alan</label>
            <select
              value={editForm.alan}
              onChange={(e) => setEditForm((prev) => ({ ...prev, alan: e.target.value }))}
              className="w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
            >
              <option value="">Seçilmedi</option>
              <option value="Sayısal">Sayısal</option>
              <option value="Eşit Ağırlık">Eşit Ağırlık</option>
              <option value="Sözel">Sözel</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-700 font-medium mb-1">Adres</label>
            <textarea
              value={editForm.address}
              onChange={(e) => setEditForm((prev) => ({ ...prev, address: e.target.value }))}
              rows={2}
              placeholder="Örn: Çankaya / Ankara"
              className="w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900 resize-none"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setEditOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">Kaydet</button>
          </div>
        </form>
      </Modal>

      <Modal open={accountModalOpen} onClose={() => setAccountModalOpen(false)} title="Öğrenci Paneli Hesabı Oluştur" icon={UserCog} maxWidth="max-w-md">
        <form onSubmit={submitAccount} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-700 font-medium mb-1">E-posta *</label>
            <input
              type="text"
              value={accountForm.email}
              onChange={(e) => setAccountForm((f) => ({ ...f, email: e.target.value }))}
              required
              placeholder="ornek@ogrenci.com"
              className="w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-medium mb-1">
              Şifre * <span className="text-slate-400 font-normal">(giriş için)</span>
            </label>
            <div className="flex gap-1">
              <input
                type="text"
                value={accountForm.password}
                onChange={(e) => setAccountForm((f) => ({ ...f, password: e.target.value }))}
                required
                className="w-full bg-white border border-slate-300 p-2 font-mono focus:outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={() => setAccountForm((f) => ({ ...f, password: generatePassword() }))}
                title="Şifre Oluştur"
                className="px-2 border border-slate-300 text-slate-600 hover:bg-slate-50 shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <p className="text-[10px] text-slate-400">
            Öğrenci bu bilgilerle /login sayfasından giriş yaparak kendi panelini (Öğrenci Paneli) görüntüleyebilir.
          </p>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setAccountModalOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">Hesap Oluştur</button>
          </div>
        </form>
      </Modal>

      <Modal open={settingsModalOpen} onClose={() => setSettingsModalOpen(false)} title="Giriş Bilgilerini Düzenle" icon={UserCog} maxWidth="max-w-md">
        <form onSubmit={submitAccountSettings} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-700 font-medium mb-1">E-posta</label>
            <input
              type="text"
              value={settingsForm.email}
              onChange={(e) => setSettingsForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="ornek@ogrenci.com"
              className="w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-medium mb-1">
              Yeni Şifre <span className="text-slate-400 font-normal">(değiştirmek istemiyorsanız boş bırakın)</span>
            </label>
            <div className="flex gap-1">
              <input
                type="text"
                value={settingsForm.password}
                onChange={(e) => setSettingsForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full bg-white border border-slate-300 p-2 font-mono focus:outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={() => setSettingsForm((f) => ({ ...f, password: generatePassword() }))}
                title="Şifre Oluştur"
                className="px-2 border border-slate-300 text-slate-600 hover:bg-slate-50 shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <p className="text-[10px] text-slate-400">
            Mevcut şifre burada gösterilemez — Supabase Auth şifreleri tek yönlü (hash) sakladığından hiçbir yerde
            düz metin olarak okunamaz. Sadece yeni bir şifre belirleyebilirsiniz.
          </p>
          <div className="pt-2 flex items-center justify-between border-t border-slate-100">
            <button type="button" onClick={handleRemoveAccount} className="text-red-600 hover:text-red-800 font-medium flex items-center gap-1">
              <Trash2 className="w-3.5 h-3.5" />
              Hesabı Kaldır
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setSettingsModalOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
              <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">Kaydet</button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal open={examsModalOpen} onClose={() => setExamsModalOpen(false)} title="Tüm Sınavlar" icon={GraduationCap} maxWidth="max-w-4xl">
        <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[480px]">
          <thead>
            <tr className="bg-slate-50 border-y border-slate-200 font-mono text-slate-500 uppercase">
              <th className="p-2">SINAV ADI</th>
              <th className="p-2">TÜR</th>
              <th className="p-2">TARİH</th>
              <th className="p-2">TR / MAT / SOS / FEN</th>
              <th className="p-2 text-right">TOPLAM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono">
            {examRows.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-slate-500 font-sans">Sınav sonucu bulunamadı.</td>
              </tr>
            )}
            {examRows.map(({ exam, result, total }) => (
              <tr key={exam.id} className="hover:bg-slate-50">
                <td className="p-2 font-sans font-medium text-slate-900">{exam.name}</td>
                <td className="p-2"><span className="bg-slate-100 border border-slate-200 px-1 py-0.5 text-slate-700">{exam.type}</span></td>
                <td className="p-2 text-slate-500">{formatDate(exam.date)}</td>
                <td className="p-2 text-slate-600">{result.turkce} / {result.matematik} / {result.sosyal} / {result.fen}</td>
                <td className="p-2 font-bold text-right text-slate-900">{total.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        <div className="text-[10px] text-slate-400 text-center pt-2">{examRows.length} sınav gösteriliyor</div>
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setExamsModalOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>

      <Modal open={writtenModalOpen} onClose={() => setWrittenModalOpen(false)} title="Tüm Yazılı Notları" icon={Edit3} maxWidth="max-w-3xl">
        <div className="bg-slate-50 border border-slate-200 p-2 text-xs text-center mb-1">
          Genel Ortalama: <strong className="text-slate-900 font-mono">{writtenAverage ?? "-"}</strong>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[360px]">
          <thead>
            <tr className="bg-slate-50 border-y border-slate-200 font-mono text-slate-500 uppercase">
              <th className="p-2">DERS</th>
              <th className="p-2">YAZILI TÜRÜ</th>
              <th className="p-2">TARİH</th>
              <th className="p-2 text-right">NOT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedWrittenExams.length === 0 && (
              <tr>
                <td colSpan={4} className="p-4 text-center text-slate-500">Yazılı kaydı bulunamadı.</td>
              </tr>
            )}
            {sortedWrittenExams.map((w) => {
              const scoreColor = w.score >= 70 ? "text-emerald-600" : w.score >= 50 ? "text-amber-600" : "text-red-600";
              return (
                <tr key={w.id} className="hover:bg-slate-50">
                  <td className="p-2 text-slate-700">{w.lesson}</td>
                  <td className="p-2 text-slate-600">{w.examType}</td>
                  <td className="p-2 text-slate-600 font-mono">{formatDate(w.date)}</td>
                  <td className={`p-2 font-mono font-bold text-right ${scoreColor}`}>{w.score}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setWrittenModalOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>

      <Modal open={homeworkModalOpen} onClose={() => setHomeworkModalOpen(false)} title="Tüm Ödevler" icon={CheckSquare} maxWidth="max-w-3xl">
        <div className="space-y-2 text-xs">
          {sortedHomeworks.length === 0 && (
            <p className="text-xs text-slate-400 italic">Ödev bulunamadı.</p>
          )}
          {sortedHomeworks.map((hw) => {
            const status = homeworkStatusForStudent(hw, studentId);
            return (
              <div key={hw.id} className={`flex items-start gap-2 p-2 border ${status.late ? "border-red-200 bg-red-50/30" : "border-slate-200 bg-white"}`}>
                <input type="checkbox" className="mt-0.5" checked={status.done} disabled={!canToggleHomework} onChange={(e) => toggleHomework(hw, e.target.checked)} />
                <div className="flex-1">
                  <div className={`font-medium ${status.done ? "line-through text-slate-400" : "text-slate-900"}`}>{hw.title}</div>
                  <div className="flex justify-between text-slate-500">
                    <span>{hw.lesson}</span>
                    <span>Son Teslim: {formatDate(hw.dueDate)}</span>
                  </div>
                </div>
                <span className={`text-[10px] px-1 font-mono border shrink-0 ${status.badgeCls}`}>{status.badge}</span>
              </div>
            );
          })}
        </div>
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setHomeworkModalOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>

      <Modal open={etutModalOpen} onClose={() => setEtutModalOpen(false)} title="Tüm Etütler" icon={CalendarClock} maxWidth="max-w-3xl">
        <div className="space-y-2 text-xs">
          {sortedEtutler.length === 0 && (
            <p className="text-xs text-slate-400 italic">Etüt kaydı bulunamadı.</p>
          )}
          {sortedEtutler.map((e) => {
            const teacher = teachers.find((t) => t.id === e.teacherId);
            return (
              <div key={e.id} className="p-2 border border-slate-200 bg-white space-y-0.5">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-medium text-slate-900 text-sm">{e.lesson}</span>
                    <span className="text-xs text-slate-500 ml-1">{e.topic}</span>
                  </div>
                  <span className={`text-[10px] font-mono font-bold uppercase border px-1 ${ETUT_STATUS_CLASS[e.status]}`}>
                    {ETUT_STATUS_LABEL[e.status]}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>{formatDate(e.date)} {e.start}-{e.end}</span>
                  <span>{teacher?.name ?? "-"}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setEtutModalOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>

      <Modal open={devamsizlikModalOpen} onClose={() => setDevamsizlikModalOpen(false)} title="Tüm Devamsızlık Kayıtları" icon={UserX} maxWidth="max-w-2xl">
        <div className="space-y-1.5 text-xs">
          {devamsizliklar.length === 0 && (
            <p className="text-slate-400 text-center py-4">Devamsızlık kaydı bulunmuyor.</p>
          )}
          {devamsizliklar.map((d) => (
            <div key={d.id} className="flex items-center justify-between border-b border-slate-100 py-1.5 last:border-0">
              <div>
                <div className="font-medium text-slate-900">{d.lesson}</div>
                <div className="text-[10px] text-slate-500">{d.teacherName}</div>
              </div>
              <span className="font-mono text-[11px] text-slate-500">{formatDate(d.date)}</span>
            </div>
          ))}
        </div>
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setDevamsizlikModalOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>

      <Modal open={programModalOpen} onClose={() => setProgramModalOpen(false)} title="Tüm Çalışma Programları" icon={NotebookTabs} maxWidth="max-w-md">
        <div className="space-y-1.5 text-xs">
          {programHistory.length === 0 && (
            <p className="text-slate-400 text-center py-4">Henüz çalışma programı oluşturulmadı.</p>
          )}
          {[...programHistory].reverse().map((rec) => {
            const isLatest = rec.id === latestProgram?.id;
            return (
              <div
                key={rec.id}
                className={`flex items-center justify-between border p-2.5 ${isLatest ? "border-slate-900 bg-slate-50" : "border-slate-200 bg-white"}`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{formatProgramWeekLabel(rec.weekStart)}</span>
                  <span className="font-mono text-[10px] text-slate-400">{Object.keys(rec.cells).length} görev</span>
                  {isLatest && (
                    <span className="bg-slate-900 text-white text-[9px] font-bold uppercase px-1.5 py-0.5">En Son</span>
                  )}
                </div>
                <button
                  onClick={() => setProgramPreview(rec)}
                  className="flex items-center gap-1 text-[10px] text-slate-600 hover:text-slate-900 shrink-0"
                >
                  <Eye className="w-3 h-3" />
                  Görüntüle
                </button>
              </div>
            );
          })}
        </div>
        <p className="text-[10px] text-slate-400 pt-1">
          Düzenleme yalnızca Öğrenci Çalışma Programı aracından yapılabilir — bu liste salt-okunurdur.
        </p>
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setProgramModalOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>

      {/* Çalışma Programı önizleme — salt-okunur, düzenleme /ogrenci-programi aracında yapılır. */}
      <Modal
        open={programPreview !== null}
        onClose={() => setProgramPreview(null)}
        title={programPreview ? `Çalışma Programı — ${formatProgramWeekLabel(programPreview.weekStart)}` : "Çalışma Programı"}
        icon={NotebookTabs}
        maxWidth="max-w-4xl"
      >
        {programPreview && student.alan ? (
          <div className="space-y-3">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px]" style={{ tableLayout: "fixed" }}>
                <thead>
                  <tr>
                    <th className="border border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] p-1.5" style={{ width: 84 }}>
                      GÜN
                    </th>
                    {ALAN_SABLONLARI[student.alan].map((ders) => (
                      <th key={ders} className="border border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] p-1.5">
                        {ders}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map((day) => (
                    <tr key={day}>
                      <td className="border border-slate-200 bg-slate-50 text-slate-900 font-bold text-center align-middle text-[11px] p-1.5">
                        {day}
                      </td>
                      {ALAN_SABLONLARI[student.alan!].map((ders) => {
                        const value = programPreview.cells[`${day}_${ders}`];
                        return (
                          <td key={ders} className="border border-slate-200 align-top p-1.5 h-14 text-[10.5px] leading-tight text-slate-700">
                            {value || <span className="text-slate-300">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[10px] text-slate-400">
              Düzenleme yalnızca Öğrenci Çalışma Programı aracından yapılabilir — bu görünüm salt-okunurdur.
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-400 text-center py-4">Bu öğrenci için alan belirlenmediğinden program görüntülenemiyor.</p>
        )}
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setProgramPreview(null)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">Kapat</button>
        </div>
      </Modal>

      <Modal open={notesModalOpen} onClose={() => setNotesModalOpen(false)} title="Tüm Görüşme Notları" icon={MessageSquare} maxWidth="max-w-3xl">
        <div className="space-y-2 text-xs">
          {notes.length === 0 && (
            <p className="text-slate-400 text-center py-4">Henüz görüşme notu eklenmemiş.</p>
          )}
          {notes.map((n) => {
            // Yönetici tüm notları, diğerleri yalnızca kendi eklediği notu silebilir.
            const canDelete = notesLevel === "full" || (acc.userId !== null && n.createdBy === acc.userId);
            return (
              <div key={n.id} className="p-3 bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex justify-between items-start text-slate-500 font-mono">
                  <span>{formatDate(n.date)} — {n.type}</span>
                  <span className="flex items-center gap-2">
                    <span>{n.createdByName}</span>
                    {canDelete && (
                      <button onClick={() => removeNote(n)} className="text-red-500 hover:text-red-700" title="Notu sil">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </span>
                </div>
                <p className="text-slate-800">{n.text}</p>
              </div>
            );
          })}
        </div>
        <div className="pt-2 flex justify-between border-t border-slate-100">
          {canAddNote && (
            <button
              onClick={() => { setNotesModalOpen(false); setNoteForm(emptyNoteForm); setNoteModalOpen(true); }}
              className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium"
            >
              Yeni Not Ekle
            </button>
          )}
          <button onClick={() => setNotesModalOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium ml-auto">Kapat</button>
        </div>
      </Modal>

      {/* Görüşme Notu Ekle Modal */}
      <Modal open={noteModalOpen} onClose={() => setNoteModalOpen(false)} title="Görüşme Notu Ekle" icon={MessageSquare} maxWidth="max-w-md">
        <form onSubmit={submitNote} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 uppercase tracking-wide">Tür</label>
              <select value={noteForm.type} onChange={(e) => setNoteForm((f) => ({ ...f, type: e.target.value }))} className="w-full bg-white border border-slate-300 p-2 text-xs focus:outline-none focus:border-slate-900">
                {GORUSME_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1 uppercase tracking-wide">Tarih</label>
              <input type="date" value={noteForm.date} onChange={(e) => setNoteForm((f) => ({ ...f, date: e.target.value }))} className="w-full bg-white border border-slate-300 p-2 text-xs focus:outline-none focus:border-slate-900" />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1 uppercase tracking-wide">Not *</label>
            <textarea value={noteForm.text} onChange={(e) => setNoteForm((f) => ({ ...f, text: e.target.value }))} rows={4} required placeholder="Görüşme detaylarını yazın..." className="w-full bg-white border border-slate-300 p-2 text-xs focus:outline-none focus:border-slate-900 resize-none" />
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setNoteModalOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">Kaydet</button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} />
      {ConfirmDialog}
    </>
  );
}
