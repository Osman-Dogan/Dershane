"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRightLeft, BookOpen, CalendarX, ChevronRight, Download, Edit3, Info, LineChart as LineChartIcon, Plus, Search, ThumbsUp, Trash2, UserPlus, UserX, Users } from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import { LineChart } from "@/components/ui/Charts";
import { usePageAccess } from "@/lib/use-access";
import { ACADEMIC_YEAR_EVENT } from "@/lib/academic-year";
import {
  addClass,
  addStudent,
  classGrade,
  deleteStudent,
  formatDate,
  getAllExams,
  getClasses,
  getResultsForExam,
  getStudents,
  ROSTER_EVENT,
  totalNet,
  updateClass,
  updateStudent,
} from "@/lib/data";
import { getKarneRecords, KARNE_EVENT, type KarneRecord } from "@/lib/karne";
import type { ClassInfo, Exam, ExamResult, Student } from "@/lib/types";
import { DERS_OTURUMU_EVENT, getOturumlarForClass, type DersOturumu } from "@/lib/ders-oturumlari";
import { DEVAMSIZLIK_EVENT, getDevamsizlikForClass, type DevamsizlikKaydi } from "@/lib/devamsizlik";

export default function SiniflarPage() {
  const acc = usePageAccess("siniflar");
  const router = useRouter();
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [karneRecords, setKarneRecords] = useState<KarneRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      // acc henüz çözülmeden (ready=false) filtreleme yapılırsa isOwn=false
      // varsayılanıyla kapsam dışı veri bir an için gösterilip kaybolur.
      if (!acc.ready) return;
      // "own": öğretmen yalnızca ders verdiği sınıfları ve o sınıfların
      // öğrencilerini görür (özet sayıları da bu kapsamla sınırlı kalır).
      const [allClasses, allStudents, allExams, karneRecords] = await Promise.all([
        getClasses(),
        getStudents(),
        getAllExams(),
        getKarneRecords(),
      ]);
      setClasses(acc.isOwn ? allClasses.filter((c) => acc.scopedClassIds.includes(c.id)) : allClasses);
      setStudents(acc.isOwn ? allStudents.filter((s) => acc.scopedStudentIds.has(s.id)) : allStudents);
      setExams(allExams);
      setKarneRecords(karneRecords);
    }
    load();
    window.addEventListener(ROSTER_EVENT, load);
    window.addEventListener(ACADEMIC_YEAR_EVENT, load);
    window.addEventListener(KARNE_EVENT, load);
    return () => {
      window.removeEventListener(ROSTER_EVENT, load);
      window.removeEventListener(ACADEMIC_YEAR_EVENT, load);
      window.removeEventListener(KARNE_EVENT, load);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acc.ready, acc.isOwn, acc.userId, acc.scopedClassIds.join(",")]);

  // useSearchParams yerine window.location kullanılıyor — bkz. app/(panel)/yazililar/page.tsx
  // "own": kapsam dışı bir sınıf id'si ?class= ile de açılamaz.
  useEffect(() => {
    if (!acc.ready) return;
    const classParam = new URLSearchParams(window.location.search).get("class");
    if (classParam) {
      if (!acc.isOwn || acc.scopedClassIds.includes(classParam)) setSelectedClassId(classParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acc.ready, acc.isOwn, acc.scopedClassIds.join(",")]);

  const [query, setQuery] = useState("");
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [toast, setToast] = useState("");

  const [newClassName, setNewClassName] = useState("");
  const emptyStudentForm = { name: "", schoolNo: "", tc: "", tel: "", veli: "", veliTel: "", email: "", address: "" };
  const [studentForm, setStudentForm] = useState(emptyStudentForm);
  const [editClassOpen, setEditClassOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassInfo | null>(null);
  const [editClassName, setEditClassName] = useState("");
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferStudent, setTransferStudent] = useState<Student | null>(null);
  const [transferTargetId, setTransferTargetId] = useState("");
  const [sinifDefteri, setSinifDefteri] = useState<DersOturumu[]>([]);
  const [devamsizlikKayitlari, setDevamsizlikKayitlari] = useState<DevamsizlikKaydi[]>([]);
  const [defterDersFilter, setDefterDersFilter] = useState("");
  const [defterRange, setDefterRange] = useState<7 | 30 | "all">(30);
  const [defterOpenDate, setDefterOpenDate] = useState<string | null>(null);

  useEffect(() => {
    async function loadDefter() {
      if (selectedClassId === null) return;
      const [defter, devamsizlik] = await Promise.all([
        getOturumlarForClass(selectedClassId),
        getDevamsizlikForClass(selectedClassId),
      ]);
      setSinifDefteri(defter);
      setDevamsizlikKayitlari(devamsizlik);
    }
    setDefterDersFilter("");
    setDefterRange(30);
    setDefterOpenDate(null);
    loadDefter();
    window.addEventListener(DERS_OTURUMU_EVENT, loadDefter);
    window.addEventListener(DEVAMSIZLIK_EVENT, loadDefter);
    return () => {
      window.removeEventListener(DERS_OTURUMU_EVENT, loadDefter);
      window.removeEventListener(DEVAMSIZLIK_EVENT, loadDefter);
    };
  }, [selectedClassId]);

  const TR_GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

  function gunAdi(iso: string): string {
    const [y, m, d] = iso.split("-").map(Number);
    return TR_GUNLER[new Date(y, m - 1, d).getDay()];
  }

  const defterDersler = useMemo(
    () => [...new Set(sinifDefteri.map((o) => o.lesson))].sort((a, b) => a.localeCompare(b, "tr")),
    [sinifDefteri]
  );

  const defterFiltered = useMemo(() => {
    const now = new Date();
    return sinifDefteri.filter((o) => {
      if (defterDersFilter && o.lesson !== defterDersFilter) return false;
      if (defterRange === "all") return true;
      const [y, m, d] = o.date.split("-").map(Number);
      const diffDays = (now.getTime() - new Date(y, m - 1, d).getTime()) / 86400000;
      return diffDays >= -1 && diffDays <= defterRange;
    });
  }, [sinifDefteri, defterDersFilter, defterRange]);

  const defterGroups = useMemo(() => {
    const map = new Map<string, DersOturumu[]>();
    for (const o of defterFiltered) {
      const list = map.get(o.date) ?? [];
      list.push(o);
      map.set(o.date, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [defterFiltered]);

  useEffect(() => {
    const dates = defterGroups.map(([date]) => date);
    if (defterOpenDate === null || !dates.includes(defterOpenDate)) {
      setDefterOpenDate(dates[0] ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defterGroups]);

  const devamsizlikOzet = useMemo(() => {
    const now = new Date();
    const buAy = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const map = new Map<string, { name: string; count: number }>();
    for (const d of devamsizlikKayitlari) {
      if (!d.date.startsWith(buAy)) continue;
      const cur = map.get(d.studentId) ?? { name: d.studentName, count: 0 };
      cur.count += 1;
      map.set(d.studentId, cur);
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [devamsizlikKayitlari]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  function handleAddClass(e: React.FormEvent) {
    e.preventDefault();
    const name = newClassName.trim();
    if (!name) return;
    if (classes.some((c) => c.name === name)) {
      alert("Bu isimde bir sınıf zaten mevcut.");
      return;
    }
    addClass(name);
    setClassModalOpen(false);
    setNewClassName("");
    showToast(`"${name}" sınıfı oluşturuldu ✓`);
  }

  function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    if (selectedClassId === null) return;
    const f = studentForm;
    if (!f.name.trim() || !f.schoolNo.trim() || !f.tc.trim() || !f.tel.trim() || !f.veli.trim() || !f.veliTel.trim()) {
      alert("Lütfen tüm zorunlu alanları doldurun.");
      return;
    }
    addStudent({
      name: f.name.trim(),
      classId: selectedClassId,
      schoolNo: f.schoolNo.trim(),
      tc: f.tc.trim(),
      tel: f.tel.trim(),
      veli: f.veli.trim(),
      veliTel: f.veliTel.trim(),
      email: f.email.trim() || "-",
      address: f.address.trim() || "-",
    });
    setStudentModalOpen(false);
    setStudentForm(emptyStudentForm);
    showToast(`${f.name.trim()} sınıfa eklendi ✓`);
  }

  function openEditClass(cls: ClassInfo, e: React.MouseEvent) {
    e.stopPropagation();
    setEditingClass(cls);
    setEditClassName(cls.name);
    setEditClassOpen(true);
  }

  function submitEditClass(e: React.FormEvent) {
    e.preventDefault();
    if (!editingClass) return;
    const name = editClassName.trim();
    if (!name) return;
    if (classes.some((c) => c.id !== editingClass.id && c.name === name)) {
      alert("Bu isimde bir sınıf zaten mevcut.");
      return;
    }
    updateClass(editingClass.id, name);
    setEditClassOpen(false);
    showToast(`Sınıf adı "${name}" olarak güncellendi ✓`);
  }

  function handleDeleteStudent(s: Student) {
    if (!confirm(`${s.name} adlı öğrenciyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`)) return;
    deleteStudent(s.id);
    showToast(`${s.name} silindi.`);
  }

  function openTransfer(s: Student) {
    setTransferStudent(s);
    setTransferTargetId("");
    setTransferOpen(true);
  }

  function submitTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferStudent || !transferTargetId) return;
    const target = classes.find((c) => c.id === transferTargetId);
    if (!target) return;
    updateStudent(transferStudent.id, { classId: transferTargetId });
    setTransferOpen(false);
    showToast(`${transferStudent.name} → ${target.name} sınıfına taşındı ✓`);
  }

  const transferOptions = useMemo(() => {
    if (!transferStudent) return [];
    const grade = classGrade(transferStudent.classId);
    return classes.filter((c) => c.id !== transferStudent.classId && classGrade(c.id) === grade);
  }, [transferStudent, classes]);

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const classStudents = students.filter((s) => s.classId === selectedClassId);

  const relevantExams = useMemo(
    () => (selectedClass ? exams.filter((e) => e.classIds.includes(selectedClass.id)) : []),
    [selectedClass, exams]
  );

  const [examResultsMap, setExamResultsMap] = useState<Record<string, ExamResult[]>>({});

  useEffect(() => {
    let active = true;
    async function load() {
      const entries = await Promise.all(
        relevantExams.map(async (e) => [e.id, await getResultsForExam(e.id)] as const)
      );
      if (active) setExamResultsMap(Object.fromEntries(entries));
    }
    if (relevantExams.length > 0) load();
    else setExamResultsMap({});
    return () => {
      active = false;
    };
  }, [relevantExams]);

  const classExamRows = useMemo(() => {
    if (!selectedClass) return [];
    const studentIds = new Set(classStudents.map((s) => s.id));
    return relevantExams
      .map((exam) => {
        const results = (examResultsMap[exam.id] ?? []).filter((r) => studentIds.has(r.studentId));
        if (results.length === 0) return null;
        const totals = results.map((r) => totalNet(r));
        const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
        return { exam, avg, highest: Math.max(...totals), lowest: Math.min(...totals) };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.exam.date.localeCompare(a.exam.date));
  }, [selectedClass, classStudents, relevantExams, examResultsMap]);

  const lastExam = classExamRows[0];
  const prevExamAvg = classExamRows[1]?.avg;

  const trendRows = useMemo(() => [...classExamRows].reverse(), [classExamRows]);

  const classTopics = useMemo(() => {
    if (!selectedClass) return [];
    const studentIds = new Set(classStudents.map((s) => s.id));
    const examIds = new Set(classExamRows.map((r) => r.exam.id));
    const relevant = karneRecords.filter((k) => studentIds.has(k.studentId) && examIds.has(k.examId));
    const map = new Map<string, { sum: number; count: number }>();
    for (const k of relevant) {
      for (const t of k.topics) {
        const cur = map.get(t.konu) ?? { sum: 0, count: 0 };
        cur.sum += t.basari;
        cur.count += 1;
        map.set(t.konu, cur);
      }
    }
    return [...map.entries()]
      .map(([konu, v]) => ({ konu, basari: Math.round(v.sum / v.count) }))
      .sort((a, b) => a.basari - b.basari);
  }, [selectedClass, classStudents, classExamRows, karneRecords]);

  const weakTopics = classTopics.filter((t) => t.basari < 50);
  const strongTopics = [...classTopics].filter((t) => t.basari >= 70).sort((a, b) => b.basari - a.basari);

  async function downloadClassReport() {
    if (!selectedClass) return;
    const { downloadPdfReport } = await import("@/lib/pdf-report");
    downloadPdfReport({
      title: `${selectedClass.name} Sınıf Raporu`,
      subtitle: "Dershane Rehberlik & Takip Sistemi — Sınıf öğrenci listesi",
      meta: [{ label: "Öğrenci Sayısı", value: String(classStudents.length) }],
      sections: [
        {
          columns: ["Ad Soyad", "Okul No", "TC", "Telefon", "Veli"],
          rows: classStudents.map((s) => [s.name, s.schoolNo, s.tc, s.tel, s.veli || "-"]),
        },
      ],
      filename: `${selectedClass.name}-sinif-raporu.pdf`,
    });
  }

  const q = query.toLocaleLowerCase("tr").trim();
  const filteredStudents = q
    ? classStudents.filter(
        (s) =>
          s.name.toLocaleLowerCase("tr").includes(q) ||
          s.schoolNo.includes(q) ||
          s.tc.includes(q) ||
          s.tel.includes(q)
      )
    : classStudents;

  const inputCls = "w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900";

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;
  // "own": kapsam dışı bir sınıfın detayına (örn. eski seçim) düşülürse engelle.
  if (selectedClassId !== null && acc.isOwn && !acc.scopedClassIds.includes(selectedClassId)) {
    return <AccessDenied />;
  }
  // Kadro yönetimi (sınıf/öğrenci ekle-sil-transfer-düzenle) yalnızca tam
  // yetkilidedir — öğretmen kendi sınıflarını salt görüntüler.
  const canManage = acc.level === "full";

  return (
    <>
      {selectedClass ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => { setSelectedClassId(null); setQuery(""); router.push("/siniflar"); }}
                className="p-2.5 -m-1 border border-slate-300 hover:bg-slate-100 text-slate-600 transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h1 className="text-lg font-bold text-slate-900">{selectedClass.name}</h1>
                <p className="text-xs text-slate-500 mt-0.5">{classStudents.length} öğrenci</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {canManage && (
                <button
                  onClick={() => { setStudentForm(emptyStudentForm); setStudentModalOpen(true); }}
                  className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 bg-slate-900 text-white font-medium hover:bg-slate-800"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Yeni Öğrenci Ekle</span>
                </button>
              )}
              <button
                onClick={downloadClassReport}
                className="flex items-center gap-1.5 px-3 py-2.5 sm:py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Rapor İndir</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-4 space-y-1">
              <span className="text-slate-500 font-medium block">Öğrenci Sayısı</span>
              <span className="text-2xl font-bold font-mono text-slate-900">{classStudents.length}</span>
            </div>
            <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-4 space-y-1">
              <span className="text-slate-500 font-medium block">Son Deneme Ort.</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono text-slate-900">{lastExam ? lastExam.avg.toFixed(1) : "-"}</span>
                {lastExam && prevExamAvg !== undefined && (
                  <span className={`font-mono text-[11px] font-semibold ${lastExam.avg >= prevExamAvg ? "text-emerald-600" : "text-red-600"}`}>
                    {lastExam.avg >= prevExamAvg ? "▲" : "▼"} {(lastExam.avg - prevExamAvg).toFixed(1)}
                  </span>
                )}
              </div>
            </div>
            <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-4 space-y-1">
              <span className="text-slate-500 font-medium block">En Yüksek Net</span>
              <span className="text-2xl font-bold font-mono text-slate-900">{lastExam ? lastExam.highest.toFixed(1) : "-"}</span>
            </div>
            <div className="bg-white border border-slate-200 border-l-4 border-l-slate-900 p-4 space-y-1">
              <span className="text-slate-500 font-medium block">En Düşük Net</span>
              <span className="text-2xl font-bold font-mono text-slate-900">{lastExam ? lastExam.lowest.toFixed(1) : "-"}</span>
            </div>
          </div>

          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Öğrenci adı, okul no veya TC ile ara..."
              className="w-full bg-slate-50 border border-slate-300 text-xs px-3 py-1.5 pr-8 focus:outline-none focus:border-slate-900"
            />
            <Search className="w-3.5 h-3.5 absolute right-2 top-2 text-slate-400" />
          </div>

          {/* Mobil/tablet: kart görünümü */}
          <div className="lg:hidden space-y-2 max-h-[500px] overflow-y-auto scroll-area">
            {filteredStudents.length === 0 && (
              <p className="bg-white border border-slate-200 p-4 text-center text-slate-500 text-xs">Bu sınıfta öğrenci bulunamadı.</p>
            )}
            {filteredStudents.map((s) => (
              <div key={s.id} className="bg-white border border-slate-200 p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <Link href={`/ogrenci/${s.id}`} className="font-semibold text-slate-900 hover:underline text-sm">{s.name}</Link>
                  {canManage && (
                    <div className="flex items-center -mr-1.5">
                      <button onClick={() => openTransfer(s)} className="text-slate-600 hover:text-slate-900 p-2.5" title="Sınıf Değiştir">
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => handleDeleteStudent(s)} className="text-red-600 hover:text-red-800 p-2.5" title="Öğrenciyi sil">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                  <div><span className="text-slate-400">Okul No: </span><span className="font-mono text-slate-600">{s.schoolNo}</span></div>
                  <div><span className="text-slate-400">TC: </span><span className="font-mono text-slate-600">{s.tc}</span></div>
                  <div><span className="text-slate-400">Tel: </span><span className="font-mono text-slate-600">{s.tel}</span></div>
                  <div><span className="text-slate-400">Veli: </span><span className="text-slate-700">{s.veli || "-"}</span></div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden lg:block bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto scroll-area">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-mono text-slate-500 uppercase sticky top-0 bg-white">
                    <th className="p-2.5">AD SOYAD</th>
                    <th className="p-2.5">OKUL NO</th>
                    <th className="p-2.5">TC</th>
                    <th className="p-2.5">TEL NO</th>
                    <th className="p-2.5">VELİ</th>
                    {canManage && <th className="p-2.5 text-right">İŞLEM</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={canManage ? 6 : 5} className="p-4 text-center text-slate-500">Bu sınıfta öğrenci bulunamadı.</td>
                    </tr>
                  )}
                  {filteredStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-medium text-slate-900">
                        <Link href={`/ogrenci/${s.id}`} className="hover:underline">{s.name}</Link>
                      </td>
                      <td className="p-2.5 font-mono text-slate-600">{s.schoolNo}</td>
                      <td className="p-2.5 font-mono text-slate-600">{s.tc}</td>
                      <td className="p-2.5 font-mono text-slate-600">{s.tel}</td>
                      <td className="p-2.5 text-slate-700 text-[11px]">{s.veli || "-"}</td>
                      {canManage && (
                        <td className="p-2.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => openTransfer(s)}
                            className="text-slate-600 hover:text-slate-900 p-1 align-middle"
                            title="Sınıf Değiştir"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteStudent(s)}
                            className="text-red-600 hover:text-red-800 p-1 ml-1 align-middle"
                            title="Öğrenciyi sil"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <LineChartIcon className="w-4 h-4 text-slate-700" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Son Deneme Trendi</h2>
                </div>
                <span className="text-[10px] font-mono text-slate-500">{classExamRows.length} deneme</span>
              </div>
              <div className="h-48">
                {trendRows.length > 0 ? (
                  <LineChart labels={trendRows.map((r) => r.exam.name)} values={trendRows.map((r) => r.avg)} />
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">Henüz deneme verisi yok.</div>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-slate-700" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Son Deneme</h2>
                </div>
                <span className="text-[10px] font-mono text-slate-500">{lastExam ? formatDate(lastExam.exam.date) : "-"}</span>
              </div>
              {lastExam ? (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between"><span className="text-slate-500">Deneme Adı</span><span className="font-bold text-slate-900">{lastExam.exam.name}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Sınıf Ortalaması</span><span className="font-mono font-bold text-slate-900">{lastExam.avg.toFixed(1)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">En Yüksek Net</span><span className="font-mono text-emerald-600 font-bold">{lastExam.highest.toFixed(1)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">En Düşük Net</span><span className="font-mono text-red-600 font-bold">{lastExam.lowest.toFixed(1)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Öğrenci Farkı</span><span className="font-mono font-bold">{(lastExam.highest - lastExam.lowest).toFixed(1)}</span></div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">Bu sınıf için deneme verisi bulunamadı.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Zayıf Konular (Acil Müdahale)</h2>
                </div>
                <span className="text-[10px] font-mono text-slate-500">Eşik: &lt;%50</span>
              </div>
              {weakTopics.length > 0 ? (
                <div className="space-y-2 text-xs">
                  {weakTopics.map((t) => (
                    <div key={t.konu} className="flex items-center justify-between border-b border-slate-100 py-1">
                      <span className="font-medium text-slate-900">{t.konu}</span>
                      <div className="flex items-center gap-3">
                        <div className="w-24 h-1.5 bg-slate-200 border border-slate-300">
                          <div className="h-full bg-red-500" style={{ width: `${t.basari}%` }} />
                        </div>
                        <span className="font-mono font-bold text-red-600">%{t.basari}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">Bu sınıf için zayıf konu bulunamadı (veya karne yüklenmedi). 👏</p>
              )}
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <ThumbsUp className="w-4 h-4 text-emerald-600" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Güçlü Konular</h2>
                </div>
                <span className="text-[10px] font-mono text-slate-500">Eşik: ≥%70</span>
              </div>
              {strongTopics.length > 0 ? (
                <div className="space-y-2 text-xs">
                  {strongTopics.map((t) => (
                    <div key={t.konu} className="flex items-center justify-between border-b border-slate-100 py-1">
                      <span className="font-medium text-slate-900">{t.konu}</span>
                      <div className="flex items-center gap-3">
                        <div className="w-24 h-1.5 bg-slate-200 border border-slate-300">
                          <div className="h-full bg-emerald-500" style={{ width: `${t.basari}%` }} />
                        </div>
                        <span className="font-mono font-bold text-emerald-600">%{t.basari}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">Bu sınıf için güçlü konu bulunamadı (veya karne yüklenmedi).</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-slate-700" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Sınıf Defteri</h2>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={defterDersFilter}
                    onChange={(e) => setDefterDersFilter(e.target.value)}
                    className="border border-slate-300 bg-white text-[11px] px-2 py-1 text-slate-700 focus:outline-none focus:border-slate-900"
                  >
                    <option value="">Tüm Dersler</option>
                    {defterDersler.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1">
                    {[
                      { label: "Son 7 Gün", val: 7 as const },
                      { label: "Son 30 Gün", val: 30 as const },
                      { label: "Tüm Dönem", val: "all" as const },
                    ].map((r) => (
                      <button
                        key={r.label}
                        onClick={() => setDefterRange(r.val)}
                        className={`border text-[11px] px-2 py-1 transition-colors ${
                          defterRange === r.val
                            ? "bg-slate-900 text-white border-slate-900 font-semibold"
                            : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {defterGroups.length > 0 ? (
                <div className="space-y-1.5 max-h-96 overflow-y-auto scroll-area">
                  {defterGroups.map(([date, items]) => {
                    const isOpen = date === defterOpenDate;
                    return (
                      <div key={date} className="border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setDefterOpenDate(isOpen ? null : date)}
                          className="w-full flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
                        >
                          <div className="flex items-center gap-2">
                            <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                            <span className="text-xs font-bold text-slate-900">{formatDate(date)}</span>
                            <span className="text-[10px] text-slate-500 font-mono">{gunAdi(date)}</span>
                          </div>
                          <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold px-2 py-0.5">
                            {items.length} ders
                          </span>
                        </button>
                        <div
                          className="overflow-hidden transition-[max-height] duration-250 ease-in-out"
                          style={{ maxHeight: isOpen ? `${items.length * 56 + 16}px` : "0px" }}
                        >
                          <div className="text-xs">
                            {items.map((o) => (
                              <div key={o.id} className="flex items-center justify-between px-3 py-1.5 border-t border-slate-100">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-slate-900">{o.lesson}</span>
                                  <span className="text-[11px] text-slate-400">({o.teacherName})</span>
                                </div>
                                <span className={o.topic ? "text-slate-600" : "text-slate-300 italic"}>
                                  {o.topic ? `İşlenen Konu: ${o.topic}` : "— konu girilmedi"}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <CalendarX className="w-6 h-6 mx-auto mb-2" />
                  Bu filtreye uyan kayıt bulunamadı.
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <UserX className="w-4 h-4 text-red-600" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Devamsızlık Özeti</h2>
                </div>
                <span className="text-[10px] font-mono text-slate-500">Bu ay</span>
              </div>
              {devamsizlikOzet.length > 0 ? (
                <div className="space-y-1.5 text-xs">
                  {devamsizlikOzet.map((d) => (
                    <div key={d.name} className="flex items-center justify-between border-b border-slate-100 py-1 last:border-0">
                      <span className="font-medium text-slate-900">{d.name}</span>
                      <span className="font-mono font-bold text-red-600">{d.count} gün</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">Bu ay devamsızlık kaydı yok.</p>
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
            <div>
              <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Sınıflar</h1>
              <p className="text-xs text-slate-500 mt-0.5">Okuldaki tüm sınıfları ve öğrencileri yönetin.</p>
            </div>
            {canManage && (
              <button
                onClick={() => { setNewClassName(""); setClassModalOpen(true); }}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-1.5 bg-slate-900 text-white font-medium hover:bg-slate-800 text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Yeni Sınıf Ekle</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {classes.map((cls) => {
              const count = students.filter((s) => s.classId === cls.id).length;
              return (
                <div
                  key={cls.id}
                  onClick={() => { setSelectedClassId(cls.id); router.push(`/siniflar?class=${cls.id}`); }}
                  className="bg-white border border-slate-200 p-4 cursor-pointer hover:border-slate-900 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-slate-900">{cls.name}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="bg-slate-100 border border-slate-200 text-slate-600 text-[10px] px-1.5 py-0.5 font-mono">
                        {count} öğrenci
                      </span>
                      {canManage && (
                        <button
                          onClick={(e) => openEditClass(cls, e)}
                          className="p-2 -m-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100"
                          title="Sınıf adını düzenle"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    <Users className="w-3.5 h-3.5" />
                    <span>{count} öğrenci</span>
                  </div>
                  <div className="mt-2 text-[10px] text-slate-400">Tıkla detayları gör</div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs border-t border-slate-200 pt-4">
            <div className="bg-white border border-slate-200 p-3">
              <span className="text-slate-500 block">Toplam Sınıf</span>
              <span className="text-2xl font-bold font-mono text-slate-900">{classes.length}</span>
            </div>
            <div className="bg-white border border-slate-200 p-3">
              <span className="text-slate-500 block">Toplam Öğrenci</span>
              <span className="text-2xl font-bold font-mono text-slate-900">{students.length}</span>
            </div>
            <div className="bg-white border border-slate-200 p-3">
              <span className="text-slate-500 block">Sınıf Başına Ort. Öğrenci</span>
              <span className="text-2xl font-bold font-mono text-slate-900">
                {classes.length > 0 ? Math.round(students.length / classes.length) : 0}
              </span>
            </div>
          </div>
        </>
      )}

      {/* Yeni Sınıf Modal */}
      <Modal open={classModalOpen} onClose={() => setClassModalOpen(false)} title="Yeni Sınıf Ekle" icon={Users} maxWidth="max-w-md">
        <form onSubmit={handleAddClass} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-700 font-medium mb-1">Sınıf Adı *</label>
            <input
              type="text"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              required
              autoFocus
              placeholder="Örn: 12-A veya 9-B"
              className={inputCls}
            />
            <p className="text-[10px] text-slate-400 mt-1">Sınıf adını tam yazın (örnek: 10-A).</p>
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setClassModalOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">Sınıfı Ekle</button>
          </div>
        </form>
      </Modal>

      {/* Sınıf Düzenle Modal */}
      <Modal open={editClassOpen} onClose={() => setEditClassOpen(false)} title="Sınıf Adını Düzenle" icon={Edit3} maxWidth="max-w-md">
        <form onSubmit={submitEditClass} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-700 font-medium mb-1">Sınıf Adı *</label>
            <input
              type="text"
              value={editClassName}
              onChange={(e) => setEditClassName(e.target.value)}
              required
              autoFocus
              placeholder="Örn: 12-A veya 9-B"
              className={inputCls}
            />
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setEditClassOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">Kaydet</button>
          </div>
        </form>
      </Modal>

      {/* Sınıf Değiştir (Transfer) Modal */}
      <Modal open={transferOpen} onClose={() => setTransferOpen(false)} title="Sınıf Değiştir" icon={ArrowRightLeft} maxWidth="max-w-md">
        <form onSubmit={submitTransfer} className="space-y-3 text-xs">
          <p className="text-slate-600">
            <strong className="text-slate-900">{transferStudent?.name}</strong> öğrencisini hangi sınıfa taşımak istiyorsunuz?
          </p>
          <div>
            <label className="block text-slate-700 font-medium mb-1">Yeni Sınıf *</label>
            <select value={transferTargetId} onChange={(e) => setTransferTargetId(e.target.value)} required className={inputCls}>
              <option value="">Sınıf Seçin</option>
              {transferOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <p className="text-[10px] text-slate-400 mt-1">
              Yalnızca öğrencinin bulunduğu kademedeki (aynı sınıf seviyesi) sınıflar listelenir.
            </p>
            {transferOptions.length === 0 && (
              <p className="text-[10px] text-amber-600 mt-1">Bu kademede taşınabilecek başka bir sınıf bulunmuyor.</p>
            )}
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setTransferOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" disabled={transferOptions.length === 0} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium disabled:opacity-40 disabled:cursor-not-allowed">Taşı</button>
          </div>
        </form>
      </Modal>

      {/* Yeni Öğrenci Modal */}
      <Modal open={studentModalOpen} onClose={() => setStudentModalOpen(false)} title="Yeni Öğrenci Ekle" icon={UserPlus}>
        <form onSubmit={handleAddStudent} className="space-y-3 text-xs">
          {[
            { key: "name", label: "Ad Soyad *", placeholder: "Örn: Ahmet Yılmaz", required: true },
            { key: "schoolNo", label: "Okul Numarası *", placeholder: "Örn: 1042", required: true },
            { key: "tc", label: "TC Kimlik No *", placeholder: "11 haneli TC", required: true, pattern: "[0-9]{11}", maxLength: 11 },
            { key: "tel", label: "Telefon No *", placeholder: "Örn: 0532 410 42 11", required: true },
            { key: "veli", label: "Veli Adı *", placeholder: "Örn: Mehmet Yılmaz (Baba)", required: true },
            { key: "veliTel", label: "Veli Telefonu *", placeholder: "Örn: 0532 111 22 33", required: true },
            { key: "email", label: "E-posta", placeholder: "örn: ahmet@gmail.com", required: false },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-slate-700 font-medium mb-1">{f.label}</label>
              <input
                type={f.key === "email" ? "email" : "text"}
                value={studentForm[f.key as keyof typeof studentForm]}
                onChange={(e) => setStudentForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                required={f.required}
                placeholder={f.placeholder}
                pattern={f.pattern}
                maxLength={f.maxLength}
                className={inputCls}
              />
            </div>
          ))}
          <div>
            <label className="block text-slate-700 font-medium mb-1">Adres</label>
            <textarea
              value={studentForm.address}
              onChange={(e) => setStudentForm((prev) => ({ ...prev, address: e.target.value }))}
              rows={2}
              placeholder="Örn: Çankaya / Ankara"
              className={`${inputCls} resize-none`}
            />
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setStudentModalOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">İptal</button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">Öğrenciyi Ekle</button>
          </div>
        </form>
      </Modal>

      {toast && (
        <div className="fixed bottom-4 right-4 bg-slate-900 text-white text-xs px-4 py-2 border border-slate-700 z-50">
          {toast}
        </div>
      )}
    </>
  );
}
