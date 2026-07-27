"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  Calendar,
  CalendarClock,
  CalendarSearch,
  Check,
  FileDown,
  History,
  Lock,
  Pin,
  Save,
  Table2,
  UserSearch,
  Wand2,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import AccessDenied from "@/components/ui/AccessDenied";
import Toast from "@/components/ui/Toast";
import { usePageAccess } from "@/lib/use-access";
import { useConfirm } from "@/lib/use-confirm";
import { getSession } from "@/lib/session";
import { className as classLabelFor, getStudents, ROSTER_EVENT } from "@/lib/data";
import { getKarnesForStudent } from "@/lib/karne";
import { topicPillClass } from "@/lib/topic-performance";
import {
  ALAN_SABLONLARI,
  CALISMA_PROGRAMI_EVENT,
  DAYS,
  SABIT_HATIRLATICI,
  dersDurumlariHesapla,
  getLatestProgramForStudent,
  getProgramsForStudent,
  saveWeekProgram,
  yogunlukAgirligi,
  yogunlukGorevi,
  type CalismaProgrami,
  type ProgramCells,
} from "@/lib/calisma-programi";
import type { Student } from "@/lib/types";

type SaveState = "none" | "saved" | "dirty";

function getMondayISO(date: Date): string {
  const day = date.getDay();
  const diffToMonday = (day === 0 ? -6 : 1) - day;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, "0");
  const d = String(monday.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatWeekLabel(weekStart: string): string {
  const [y, m, d] = weekStart.split("-").map(Number);
  const start = new Date(y, (m || 1) - 1, d || 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = (dt: Date) => `${String(dt.getDate()).padStart(2, "0")}.${String(dt.getMonth() + 1).padStart(2, "0")}`;
  return `${fmt(start)} - ${fmt(end)}`;
}

function formatSavedAt(iso: string): string {
  return new Date(iso).toLocaleDateString("tr-TR", { day: "2-digit", month: "short", year: "numeric" });
}

export default function OgrenciProgramiPage() {
  const acc = usePageAccess("ogrenciProfil");
  const session = getSession();
  const { confirm, ConfirmDialog } = useConfirm();

  const [students, setStudents] = useState<Student[]>([]);
  const [query, setQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const [karneRecords, setKarneRecords] = useState<Awaited<ReturnType<typeof getKarnesForStudent>>>([]);
  const [history, setHistory] = useState<CalismaProgrami[]>([]);
  const [weekStart, setWeekStart] = useState<string>(getMondayISO(new Date()));
  const [cells, setCells] = useState<ProgramCells>({});
  const [lockedKeys, setLockedKeys] = useState<Record<string, boolean>>({});
  const [saveState, setSaveState] = useState<SaveState>("none");
  const [currentProgramId, setCurrentProgramId] = useState<string | null>(null);

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const dragSrcKey = useRef<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  }

  useEffect(() => {
    if (!acc.ready) return;
    async function load() {
      setStudents(await getStudents());
    }
    load();
    window.addEventListener(ROSTER_EVENT, load);
    return () => window.removeEventListener(ROSTER_EVENT, load);
  }, [acc.ready]);

  // Kaydedilmemiş değişiklik uyarısı gerektirmeyen sessiz geçmiş yenilemesi
  // (başka bir sekmede/kaynakta program değiştiğinde listeyi tazeler).
  useEffect(() => {
    if (!selectedStudent) return;
    async function refreshHistory() {
      if (!selectedStudent) return;
      setHistory(await getProgramsForStudent(selectedStudent.id));
    }
    window.addEventListener(CALISMA_PROGRAMI_EVENT, refreshHistory);
    return () => window.removeEventListener(CALISMA_PROGRAMI_EVENT, refreshHistory);
  }, [selectedStudent]);

  async function selectStudent(s: Student) {
    setSelectedStudent(s);
    setQuery(s.name);
    setDropdownOpen(false);
    setLockedKeys({});

    const [karnes, latest, hist] = await Promise.all([
      getKarnesForStudent(s.id),
      getLatestProgramForStudent(s.id),
      getProgramsForStudent(s.id),
    ]);
    setKarneRecords(karnes);
    setHistory(hist);

    if (latest) {
      setCells(latest.cells);
      setWeekStart(latest.weekStart);
      setCurrentProgramId(latest.id);
      setSaveState("saved");
    } else {
      setCells({});
      setWeekStart(getMondayISO(new Date()));
      setCurrentProgramId(null);
      setSaveState("none");
    }
  }

  const hasAlan = !!selectedStudent?.alan;
  const dersler = selectedStudent?.alan ? ALAN_SABLONLARI[selectedStudent.alan] : [];

  const dersDurumlari = useMemo(
    () => (selectedStudent?.alan ? dersDurumlariHesapla(selectedStudent.alan, karneRecords) : []),
    [selectedStudent, karneRecords]
  );

  const q = query.trim().toLocaleLowerCase("tr");
  const filteredStudents = useMemo(() => {
    if (!q) return students;
    return students.filter(
      (s) => s.name.toLocaleLowerCase("tr").includes(q) || classLabelFor(s.classId).toLocaleLowerCase("tr").includes(q)
    );
  }, [students, q]);

  function markDirtyIfSaved() {
    setSaveState((s) => (s === "saved" ? "dirty" : s));
  }

  function onCellEdit(key: string, value: string) {
    setCells((prev) => ({ ...prev, [key]: value }));
    markDirtyIfSaved();
  }

  function toggleLock(key: string) {
    setLockedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
    showToast(lockedKeys[key] ? "Hücre kilidi kaldırıldı." : "Hücre kilitlendi — bir sonraki oluşturmada korunacak.");
  }

  function generateProgram() {
    if (!selectedStudent?.alan) return;
    let dayPointer = 0;
    const next = { ...cells };
    for (const durum of dersDurumlari) {
      const gorev = yogunlukGorevi(durum);
      const kacGun = yogunlukAgirligi(durum.avg);
      for (let i = 0; i < kacGun; i++) {
        let attempts = 0;
        while (attempts < DAYS.length) {
          const day = DAYS[dayPointer % DAYS.length];
          dayPointer++;
          attempts++;
          const key = `${day}_${durum.ders}`;
          if (lockedKeys[key]) continue;
          next[key] = gorev;
          break;
        }
      }
    }
    setCells(next);
    markDirtyIfSaved();
    showToast("Program oluşturuldu ✓ (zayıf derslere daha fazla görev verildi)");
  }

  function clearProgram() {
    setCells((prev) => {
      const next = { ...prev };
      for (const day of DAYS) {
        for (const ders of dersler) {
          const key = `${day}_${ders}`;
          if (!lockedKeys[key]) delete next[key];
        }
      }
      return next;
    });
    markDirtyIfSaved();
    showToast("Program temizlendi (kilitli hücreler korundu).");
  }

  function fillDown(key: string) {
    const [gun, ...rest] = key.split("_");
    const ders = rest.join("_");
    const sourceValue = (cells[key] || "").trim();
    if (!sourceValue) {
      showToast("Önce bu hücreye bir değer girin.");
      return;
    }
    const gunIndex = DAYS.indexOf(gun);
    if (gunIndex === DAYS.length - 1) {
      showToast("Bu zaten haftanın son günü.");
      return;
    }
    let doldu = 0;
    let atlandi = 0;
    const next = { ...cells };
    for (let i = gunIndex + 1; i < DAYS.length; i++) {
      const targetKey = `${DAYS[i]}_${ders}`;
      if (lockedKeys[targetKey]) {
        atlandi++;
        continue;
      }
      next[targetKey] = sourceValue;
      doldu++;
    }
    setCells(next);
    markDirtyIfSaved();
    if (doldu === 0) {
      showToast("Alttaki tüm günler kilitli, kopyalanacak hücre yok.");
    } else {
      showToast(`"${ders}" için ${doldu} güne kopyalandı${atlandi ? ` (${atlandi} kilitli hücre atlandı)` : ""}.`);
    }
  }

  function handleDragStart(key: string) {
    if (lockedKeys[key]) return;
    dragSrcKey.current = key;
  }
  function handleDragOver(e: React.DragEvent, key: string) {
    e.preventDefault();
    setDragOverKey(key);
  }
  function handleDrop(e: React.DragEvent, targetKey: string) {
    e.preventDefault();
    setDragOverKey(null);
    const srcKey = dragSrcKey.current;
    dragSrcKey.current = null;
    if (!srcKey || srcKey === targetKey) return;
    if (lockedKeys[targetKey]) {
      showToast("Hedef hücre kilitli.");
      return;
    }
    setCells((prev) => {
      const next = { ...prev };
      const tmp = next[srcKey] ?? "";
      next[srcKey] = next[targetKey] ?? "";
      next[targetKey] = tmp;
      return next;
    });
    markDirtyIfSaved();
  }

  async function handleSave() {
    if (!selectedStudent) return;
    const filled = Object.entries(cells).filter(([, v]) => v && v.trim());
    if (filled.length === 0) {
      showToast("Kaydetmeden önce en az bir hücreye görev girin.");
      return;
    }
    const trimmed: ProgramCells = Object.fromEntries(filled.map(([k, v]) => [k, v.trim()]));
    try {
      const result = await saveWeekProgram(selectedStudent.id, weekStart, trimmed);
      setCells(trimmed);
      setCurrentProgramId(result.id);
      setSaveState("saved");
      showToast(`Program kaydedildi ✓ — ${selectedStudent.name} profilinde görünecek.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Program kaydedilemedi.");
    }
  }

  async function requestLoadWeek(rec: CalismaProgrami) {
    if (saveState === "dirty") {
      if (!(await confirm("Kaydedilmemiş değişiklikler kaybolacak. Devam edilsin mi?"))) return;
    }
    setCells(rec.cells);
    setWeekStart(rec.weekStart);
    setCurrentProgramId(rec.id);
    setSaveState("saved");
    setLockedKeys({});
    setHistoryModalOpen(false);
    showToast(`${formatWeekLabel(rec.weekStart)} haftası yüklendi.`);
  }

  async function handleDownloadPdf() {
    if (!selectedStudent?.alan) return;
    const { downloadCalismaProgramiPdf } = await import("@/lib/calisma-programi-pdf");
    downloadCalismaProgramiPdf({
      studentName: selectedStudent.name,
      classLabel: classLabelFor(selectedStudent.classId),
      alan: selectedStudent.alan,
      weekStart,
      cells,
    });
    showToast("PDF indirildi ✓ (metin tabanlı, seçilebilir/aranabilir)");
  }

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;
  if (session?.role !== "rehber" && session?.role !== "yonetici") return <AccessDenied />;

  const reversedHistory = [...history].reverse();
  const visibleHistory = reversedHistory.slice(0, 5);

  const saveBtnLabel = saveState === "saved" ? "Kaydedildi" : saveState === "dirty" ? "Değişiklikleri Kaydet" : "Programı Kaydet";
  const saveBtnCls =
    saveState === "saved"
      ? "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
      : saveState === "dirty"
      ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
      : "border-slate-900 bg-white text-slate-900 hover:bg-slate-50";

  function historyRow(rec: CalismaProgrami, opts: { inModal: boolean }) {
    const isCurrent = rec.id === currentProgramId;
    const gorevSayisi = Object.keys(rec.cells).length;
    return (
      <div
        key={rec.id}
        className={`flex items-center justify-between border p-2.5 text-xs ${isCurrent ? "border-slate-900 bg-slate-50" : "border-slate-200 bg-white"}`}
      >
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-900">{formatWeekLabel(rec.weekStart)}</span>
          <span className="font-mono text-[10px] text-slate-400">{gorevSayisi} görev · {formatSavedAt(rec.updatedAt)}</span>
          {isCurrent && (
            <span className="bg-slate-900 text-white text-[9px] font-bold uppercase px-1.5 py-0.5">Şu An Görüntülenen</span>
          )}
        </div>
        {!isCurrent && (
          <button
            onClick={() => requestLoadWeek(rec)}
            className="px-2 py-1 border border-slate-300 text-slate-700 hover:bg-slate-100 text-[11px] font-medium"
          >
            Bu Haftayı Yükle
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <CalendarClock className="w-5 h-5" />
          Öğrenci Çalışma Programı
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">Zayıf konulara göre otomatik haftalık program oluşturun, elle düzenleyin.</p>
      </div>

      {/* ÖĞRENCİ SEÇİMİ */}
      <div className="bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-200 pb-2">
          <UserSearch className="w-3.5 h-3.5" />
          Öğrenci Seçimi
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative" style={{ width: 260 }}>
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              onFocus={() => setDropdownOpen(true)}
              onBlur={() => setTimeout(() => setDropdownOpen(false), 150)}
              placeholder="Öğrenci ara..."
              className="w-full bg-slate-50 border border-slate-300 text-xs px-3 py-2 focus:outline-none focus:border-slate-900"
            />
            {dropdownOpen && (
              <div className="absolute top-full left-0 right-0 bg-white border border-slate-200 max-h-56 overflow-y-auto z-20 animate-dropdown-in">
                {filteredStudents.length === 0 && (
                  <div className="px-3 py-2 text-xs text-slate-400">Sonuç bulunamadı</div>
                )}
                {/* Büyük okullarda (100+ öğrenci) arama kutusu boşken tüm listeyi
                    DOM'a basmamak için gösterilen satır sayısı sınırlanır. */}
                {filteredStudents.slice(0, 30).map((s) => (
                  <div
                    key={s.id}
                    onMouseDown={() => selectStudent(s)}
                    className="px-3 py-2 text-xs cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-100"
                  >
                    <div className="font-medium text-slate-900">{s.name}</div>
                    <div className="text-slate-400 text-[11px]">{classLabelFor(s.classId)} · {s.alan ?? "Alan belirlenmemiş"}</div>
                  </div>
                ))}
                {filteredStudents.length > 30 && (
                  <div className="px-3 py-1.5 text-[10px] text-slate-400 text-center border-t border-slate-100">
                    +{filteredStudents.length - 30} öğrenci daha — daraltmak için aramaya devam edin
                  </div>
                )}
              </div>
            )}
          </div>

          {selectedStudent && (
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 px-3 py-1.5">
              <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                {selectedStudent.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm font-bold text-slate-900">{selectedStudent.name}</span>
              <span className="text-slate-300">·</span>
              <span className="font-mono text-xs text-slate-500">{classLabelFor(selectedStudent.classId)}</span>
              <span className="text-slate-300">·</span>
              <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold uppercase px-2 py-0.5">
                {selectedStudent.alan ?? "—"}
              </span>
              {saveState === "saved" && (
                <span className="bg-green-50 text-green-700 border border-green-200 text-[10px] font-semibold px-2 py-0.5 flex items-center gap-1">
                  <Check className="w-2.5 h-2.5" />Profilde Görünüyor
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={weekStart}
              onChange={(e) => setWeekStart(e.target.value)}
              className="font-mono text-xs outline-none bg-transparent"
            />
          </div>

          <div className="flex items-center gap-2 ml-auto flex-wrap">
            <button
              onClick={generateProgram}
              disabled={!selectedStudent || !hasAlan}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Wand2 className="w-3.5 h-3.5" />Program Oluştur
            </button>
            <button
              onClick={clearProgram}
              disabled={!selectedStudent || !hasAlan}
              className="px-3 py-1.5 border border-slate-300 text-slate-600 text-xs font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Temizle
            </button>
            <button
              onClick={handleSave}
              disabled={!selectedStudent || !hasAlan}
              className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed ${saveBtnCls}`}
            >
              {saveState === "saved" ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              {saveBtnLabel}
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={!selectedStudent || !hasAlan}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <FileDown className="w-3.5 h-3.5" />PDF İndir
            </button>
          </div>
        </div>
      </div>

      {selectedStudent && !hasAlan && (
        <div className="bg-amber-50 border border-amber-200 p-4 flex items-start gap-2 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>{selectedStudent.name}</strong> için alan (Sayısal / Eşit Ağırlık / Sözel) belirlenmemiş. Program
            oluşturmadan önce lütfen{" "}
            <Link href={`/ogrenci/${selectedStudent.id}`} className="underline font-semibold">
              öğrenci profilinden
            </Link>{" "}
            öğrencinin alanını ayarlayın.
          </span>
        </div>
      )}

      {selectedStudent && hasAlan && (
        <>
          {/* ZAYIF/GÜÇLÜ KONU ÖZETİ */}
          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-900 border-b border-slate-200 pb-2">
              <Activity className="w-3.5 h-3.5" />
              Ders Bazlı Durum (Karne Verisine Göre)
            </div>
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
              {dersDurumlari.map((d) => (
                <div key={d.ders} className="border border-slate-200 p-3 hover:border-slate-400 transition-colors">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-900">{d.ders}</span>
                    <span className="font-mono text-[10px] bg-slate-100 border border-slate-200 text-slate-500 px-1.5 py-0.5">
                      {d.avg !== null ? `Ort. %${d.avg}` : "Veri yok"}
                    </span>
                  </div>
                  {d.weakest && (
                    <span className={`inline-block px-1.5 py-0.5 border text-[10px] font-mono ${topicPillClass(d.weakest.basari)}`}>
                      {d.weakest.konu}: %{d.weakest.basari}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* GEÇMİŞ PROGRAMLAR */}
          {history.length > 0 && (
            <div className="bg-white border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-900">
                  <History className="w-3.5 h-3.5" />
                  Geçmiş Programlar
                </div>
                {history.length > 5 && (
                  <button onClick={() => setHistoryModalOpen(true)} className="text-[10px] text-blue-600 hover:underline font-medium">
                    Tümünü Gör ({history.length})
                  </button>
                )}
              </div>
              <div className="space-y-1.5">{visibleHistory.map((rec) => historyRow(rec, { inModal: false }))}</div>
            </div>
          )}

          {/* PROGRAM TABLOSU */}
          <div className="bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-900">
                <Table2 className="w-3.5 h-3.5" />
                Haftalık Program
              </div>
              <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                Kilit ile koruyun, sürükle-bırak ile taşıyın, <ArrowDownToLine className="w-3 h-3 inline" /> ile alttaki günlere kopyalayın
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[11px]" style={{ tableLayout: "fixed" }}>
                <thead>
                  <tr>
                    <th className="border border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] p-1.5" style={{ width: 84 }}>
                      GÜN
                    </th>
                    {dersler.map((d) => (
                      <th key={d} className="border border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase text-[10px] p-1.5">
                        {d}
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
                      {dersler.map((ders) => {
                        const key = `${day}_${ders}`;
                        const locked = !!lockedKeys[key];
                        const isDragOver = dragOverKey === key;
                        return (
                          <td
                            key={key}
                            draggable={!locked}
                            onDragStart={() => handleDragStart(key)}
                            onDragOver={(e) => handleDragOver(e, key)}
                            onDragLeave={() => setDragOverKey((k) => (k === key ? null : k))}
                            onDrop={(e) => handleDrop(e, key)}
                            className={`relative border border-slate-200 align-top p-1 h-14 ${locked ? "bg-slate-100" : "bg-white"} ${isDragOver ? "bg-blue-50 outline-dashed outline-2 outline-blue-500 -outline-offset-2" : ""}`}
                          >
                            <button
                              onClick={() => toggleLock(key)}
                              title="Kilitle — otomatik oluşturmada korunur"
                              className={`absolute top-0.5 right-0.5 w-3.5 h-3.5 flex items-center justify-center border z-10 ${locked ? "bg-slate-900 border-slate-900" : "bg-white/80 border-slate-200 hover:bg-slate-100"}`}
                            >
                              <Lock className={`w-2 h-2 ${locked ? "text-white" : "text-slate-500"}`} />
                            </button>
                            <textarea
                              value={cells[key] ?? ""}
                              onChange={(e) => onCellEdit(key, e.target.value)}
                              disabled={locked}
                              placeholder="—"
                              className="w-full h-full min-h-[40px] bg-transparent border-none outline-none resize-none text-[10.5px] leading-tight font-sans pt-3 pb-3 disabled:text-slate-500 disabled:cursor-not-allowed"
                            />
                            <button
                              onClick={() => fillDown(key)}
                              title="Bu değeri alttaki günlere kopyala"
                              className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 flex items-center justify-center border bg-white/80 border-slate-200 hover:bg-slate-100 z-10"
                            >
                              <ArrowDownToLine className="w-2 h-2 text-slate-500" />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-amber-50 border border-amber-200 p-2.5 flex items-start gap-2 text-xs text-amber-900">
              <Pin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{SABIT_HATIRLATICI[selectedStudent.alan!]}</span>
            </div>
          </div>
        </>
      )}

      {!selectedStudent && (
        <div className="text-center py-16 text-slate-400 text-sm">
          <CalendarSearch className="w-8 h-8 mx-auto mb-2" />
          Programı oluşturmak için önce bir öğrenci seçin.
        </div>
      )}

      {/* TÜM GEÇMİŞ PROGRAMLAR MODALI */}
      <Modal open={historyModalOpen} onClose={() => setHistoryModalOpen(false)} title="Tüm Geçmiş Programlar" icon={History} maxWidth="max-w-md">
        <div className="space-y-1.5">{reversedHistory.map((rec) => historyRow(rec, { inModal: true }))}</div>
        <div className="pt-2 flex justify-end border-t border-slate-100">
          <button onClick={() => setHistoryModalOpen(false)} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 text-xs font-medium">
            Kapat
          </button>
        </div>
      </Modal>

      <Toast message={toast} />
      {ConfirmDialog}
    </>
  );
}
