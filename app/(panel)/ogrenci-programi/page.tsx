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
  createProgram,
  dersDurumlariHesapla,
  getLatestProgramForStudent,
  getProgramsForStudent,
  overwriteProgram,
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
  const [currentProgramName, setCurrentProgramName] = useState<string>("");

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveMode, setSaveMode] = useState<"new" | "overwrite">("new");
  const [saveNameInput, setSaveNameInput] = useState("");
  const [overwriteTargetId, setOverwriteTargetId] = useState<string>("");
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
      setCurrentProgramName(latest.name);
      setSaveState("saved");
    } else {
      setCells({});
      setWeekStart(getMondayISO(new Date()));
      setCurrentProgramId(null);
      setCurrentProgramName("");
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

  function openSaveModal() {
    if (!selectedStudent) return;
    const filled = Object.entries(cells).filter(([, v]) => v && v.trim());
    if (filled.length === 0) {
      showToast("Kaydetmeden önce en az bir hücreye görev girin.");
      return;
    }
    setSaveMode(currentProgramId ? "overwrite" : "new");
    setSaveNameInput(currentProgramName || `${formatWeekLabel(weekStart)} Programı`);
    setOverwriteTargetId(currentProgramId ?? history[history.length - 1]?.id ?? "");
    setSaveModalOpen(true);
  }

  async function confirmSave() {
    if (!selectedStudent) return;
    const name = saveNameInput.trim();
    if (!name) {
      showToast("Program için bir isim girin.");
      return;
    }
    const filled = Object.entries(cells).filter(([, v]) => v && v.trim());
    const trimmed: ProgramCells = Object.fromEntries(filled.map(([k, v]) => [k, v.trim()]));
    try {
      const result =
        saveMode === "overwrite" && overwriteTargetId
          ? await overwriteProgram(overwriteTargetId, { name, weekStart, cells: trimmed })
          : await createProgram({ studentId: selectedStudent.id, name, weekStart, cells: trimmed });
      setCells(trimmed);
      setCurrentProgramId(result.id);
      setCurrentProgramName(result.name);
      setSaveState("saved");
      setSaveModalOpen(false);
      setHistory(await getProgramsForStudent(selectedStudent.id));
      showToast(`"${name}" kaydedildi ✓ — ${selectedStudent.name} profilinde görünecek.`);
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
    setCurrentProgramName(rec.name);
    setSaveState("saved");
    setLockedKeys({});
    setHistoryModalOpen(false);
    showToast(`"${rec.name}" yüklendi.`);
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
      programName: currentProgramName || undefined,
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
      ? "border-sage bg-sage text-olive hover:bg-opacity-80"
      : saveState === "dirty"
      ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
      : "border-primary bg-card text-primary hover:bg-background";

  function historyRow(rec: CalismaProgrami, opts: { inModal: boolean }) {
    const isCurrent = rec.id === currentProgramId;
    const gorevSayisi = Object.keys(rec.cells).length;
    return (
      <div
        key={rec.id}
        className={`flex items-center justify-between border p-3 text-xs rounded-xl ${isCurrent ? "border-teal bg-sage/30" : "border-border bg-card"}`}
      >
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold text-primary truncate">{rec.name}</span>
            {isCurrent && (
              <span className="bg-teal text-white text-[9px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0">Şu An Görüntülenen</span>
            )}
          </div>
          <span className="text-[11px] text-secondary">
            {formatWeekLabel(rec.weekStart)} · {gorevSayisi} görev · {formatSavedAt(rec.updatedAt)}
          </span>
        </div>
        {!isCurrent && (
          <button
            onClick={() => requestLoadWeek(rec)}
            className="px-3 py-1.5 border border-border text-secondary hover:bg-background text-[11px] font-medium shrink-0 rounded-full transition-colors"
          >
            Yükle
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold text-primary tracking-tight flex items-center gap-2">
          <CalendarClock className="w-6 h-6 text-teal" />
          Öğrenci Çalışma Programı
        </h1>
        <p className="text-sm text-secondary mt-0.5">Zayıf konulara göre otomatik haftalık program oluşturun, elle düzenleyin.</p>
      </div>

      {/* ÖĞRENCİ SEÇİMİ */}
      <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b border-border pb-3">
          <UserSearch className="w-4 h-4 text-teal" />
          Öğrenci Seçimi
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
          <div className="relative w-full sm:w-[260px]">
            <UserSearch className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone" />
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
              className="w-full bg-card border border-border text-sm pl-10 pr-3 py-2.5 rounded-full focus:outline-none focus:border-teal transition-colors"
            />
            {dropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border max-h-56 overflow-y-auto z-20 animate-dropdown-in rounded-xl shadow-medium">
                {filteredStudents.length === 0 && (
                  <div className="px-3 py-2 text-xs text-stone">Sonuç bulunamadı</div>
                )}
                {/* Büyük okullarda (100+ öğrenci) arama kutusu boşken tüm listeyi
                    DOM'a basmamak için gösterilen satır sayısı sınırlanır. */}
                {filteredStudents.slice(0, 30).map((s) => (
                  <div
                    key={s.id}
                    onMouseDown={() => selectStudent(s)}
                    className="px-3 py-2 text-xs cursor-pointer border-b border-background last:border-0 hover:bg-background"
                  >
                    <div className="font-medium text-primary">{s.name}</div>
                    <div className="text-stone text-[11px]">{classLabelFor(s.classId)} · {s.alan ?? "Alan belirlenmemiş"}</div>
                  </div>
                ))}
                {filteredStudents.length > 30 && (
                  <div className="px-3 py-1.5 text-[10px] text-stone text-center border-t border-background">
                    +{filteredStudents.length - 30} öğrenci daha — daraltmak için aramaya devam edin
                  </div>
                )}
              </div>
            )}
          </div>

          {selectedStudent && (
            <div className="flex items-center gap-2 bg-background border border-border px-3 py-1.5 flex-wrap rounded-full">
              <div className="w-8 h-8 rounded-full bg-olive text-white flex items-center justify-center font-bold text-xs shrink-0">
                {selectedStudent.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm font-bold text-primary">{selectedStudent.name}</span>
              <span className="text-stone">·</span>
              <span className="text-xs text-secondary">{classLabelFor(selectedStudent.classId)}</span>
              <span className="text-stone">·</span>
              <span className="bg-sage text-olive border border-[#B8CFBF] text-[10px] font-bold uppercase px-2 py-0.5 rounded-full">
                {selectedStudent.alan ?? "—"}
              </span>
              {saveState === "saved" && (
                <span className="bg-sage text-olive text-[10px] font-semibold px-2 py-0.5 flex items-center gap-1 rounded-full">
                  <Check className="w-2.5 h-2.5" />Profilde Görünüyor
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 border border-border px-3 py-2 sm:py-1.5 text-xs text-secondary w-full sm:w-auto rounded-full">
            <Calendar className="w-3.5 h-3.5 text-stone shrink-0" />
            <input
              type="date"
              value={weekStart}
              onChange={(e) => setWeekStart(e.target.value)}
              className="text-xs outline-none bg-transparent w-full sm:w-auto"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:ml-auto sm:flex-wrap">
            <button
              onClick={generateProgram}
              disabled={!selectedStudent || !hasAlan}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-1.5 bg-olive text-white font-semibold text-xs hover:bg-opacity-90 disabled:opacity-40 disabled:cursor-not-allowed col-span-2 sm:col-auto rounded-full transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" />Program Oluştur
            </button>
            <button
              onClick={clearProgram}
              disabled={!selectedStudent || !hasAlan}
              className="flex items-center justify-center px-4 py-2.5 sm:py-1.5 border border-border text-secondary text-xs font-medium hover:bg-background disabled:opacity-40 disabled:cursor-not-allowed rounded-full transition-colors"
            >
              Temizle
            </button>
            <button
              onClick={openSaveModal}
              disabled={!selectedStudent || !hasAlan}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-1.5 border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed rounded-full transition-colors ${saveBtnCls}`}
            >
              {saveState === "saved" ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              {saveBtnLabel}
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={!selectedStudent || !hasAlan}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-1.5 bg-teal text-white text-xs font-semibold hover:bg-opacity-90 disabled:opacity-40 disabled:cursor-not-allowed col-span-2 sm:col-auto rounded-full transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />PDF İndir
            </button>
          </div>
        </div>
      </div>

      {selectedStudent && !hasAlan && (
        <div className="bg-amber-50 border border-amber-200 p-4 flex items-start gap-2 text-xs text-amber-800 rounded-2xl">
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
          <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
            <div className="flex items-center gap-2 text-sm font-semibold text-primary border-b border-border pb-3">
              <Activity className="w-4 h-4 text-teal" />
              Ders Bazlı Durum (Karne Verisine Göre)
            </div>
            <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
              {dersDurumlari.map((d) => (
                <div key={d.ders} className="border border-border p-3.5 rounded-xl hover:border-teal transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-primary">{d.ders}</span>
                    <span className="text-[10px] bg-background border border-border text-secondary px-2 py-0.5 rounded-full">
                      {d.avg !== null ? `Ort. %${d.avg}` : "Veri yok"}
                    </span>
                  </div>
                  {d.weakest && (
                    <span className={`inline-block px-2 py-0.5 text-[10px] font-medium rounded-full ${topicPillClass(d.weakest.basari)}`}>
                      {d.weakest.konu}: %{d.weakest.basari}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* GEÇMİŞ PROGRAMLAR */}
          {history.length > 0 && (
            <div className="bg-card border border-border p-6 space-y-2 rounded-2xl shadow-soft">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <History className="w-4 h-4 text-teal" />
                  Geçmiş Programlar
                </div>
                {history.length > 5 && (
                  <button onClick={() => setHistoryModalOpen(true)} className="text-xs text-teal hover:underline font-medium">
                    Tümünü Gör ({history.length})
                  </button>
                )}
              </div>
              <div className="space-y-1.5 pt-1">{visibleHistory.map((rec) => historyRow(rec, { inModal: false }))}</div>
            </div>
          )}

          {/* PROGRAM TABLOSU */}
          <div className="bg-card border border-border p-6 space-y-3 rounded-2xl shadow-soft">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                <Table2 className="w-4 h-4 text-teal" />
                Haftalık Program
              </div>
              <span className="text-[11px] text-secondary flex items-center gap-1">
                Kilit ile koruyun, sürükle-bırak ile taşıyın, <ArrowDownToLine className="w-3 h-3 inline" /> ile alttaki günlere kopyalayın
              </span>
            </div>
            <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 rounded-xl">
              <table className="text-[11px]" style={{ minWidth: "100%", borderCollapse: "separate", borderSpacing: 0 }}>
                <thead>
                  <tr>
                    <th
                      className="sticky left-0 z-20 border-t border-b border-l border-r border-border bg-background text-secondary font-semibold uppercase text-[10px] p-2 rounded-tl-xl"
                      style={{ width: 84, minWidth: 84 }}
                    >
                      GÜN
                    </th>
                    {dersler.map((d, i) => (
                      <th
                        key={d}
                        className={`border-t border-b border-r border-border bg-background text-secondary font-semibold uppercase text-[10px] p-2 ${i === dersler.length - 1 ? "rounded-tr-xl" : ""}`}
                        style={{ width: 128, minWidth: 128 }}
                      >
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map((day) => (
                    <tr key={day}>
                      <td
                        className="sticky left-0 z-20 border-b border-l border-r border-border bg-background text-primary font-bold text-center align-middle text-[11px] p-2"
                        style={{ width: 84, minWidth: 84 }}
                      >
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
                            style={{ width: 128, minWidth: 128 }}
                            className={`relative border-b border-r border-border align-top p-1 h-16 ${locked ? "bg-background" : "bg-card"} ${isDragOver ? "bg-sage/40 outline-dashed outline-2 outline-teal -outline-offset-2" : ""}`}
                          >
                            <button
                              onClick={() => toggleLock(key)}
                              title="Kilitle — otomatik oluşturmada korunur"
                              className={`absolute top-0.5 right-0.5 w-5 h-5 flex items-center justify-center border rounded-full z-10 ${locked ? "bg-primary border-primary" : "bg-card/90 border-border hover:bg-background"}`}
                            >
                              <Lock className={`w-3 h-3 ${locked ? "text-white" : "text-secondary"}`} />
                            </button>
                            <textarea
                              value={cells[key] ?? ""}
                              onChange={(e) => onCellEdit(key, e.target.value)}
                              disabled={locked}
                              placeholder="—"
                              className="w-full h-full min-h-[48px] bg-transparent border-none outline-none resize-none text-[11px] leading-tight font-sans pt-4 pb-4 disabled:text-secondary disabled:cursor-not-allowed"
                            />
                            <button
                              onClick={() => fillDown(key)}
                              title="Bu değeri alttaki günlere kopyala"
                              className="absolute bottom-0.5 right-0.5 w-5 h-5 flex items-center justify-center border rounded-full bg-card/90 border-border hover:bg-background z-10"
                            >
                              <ArrowDownToLine className="w-3 h-3 text-secondary" />
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-sage/40 border border-[#B8CFBF] p-3 flex items-start gap-2 text-xs text-olive rounded-xl">
              <Pin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{SABIT_HATIRLATICI[selectedStudent.alan!]}</span>
            </div>
          </div>
        </>
      )}

      {!selectedStudent && (
        <div className="text-center py-16 text-stone text-sm">
          <CalendarSearch className="w-8 h-8 mx-auto mb-2" />
          Programı oluşturmak için önce bir öğrenci seçin.
        </div>
      )}

      {/* TÜM GEÇMİŞ PROGRAMLAR MODALI */}
      <Modal open={historyModalOpen} onClose={() => setHistoryModalOpen(false)} title="Tüm Geçmiş Programlar" icon={History} maxWidth="max-w-md">
        <div className="space-y-1.5">{reversedHistory.map((rec) => historyRow(rec, { inModal: true }))}</div>
        <div className="pt-3 flex justify-end border-t border-border mt-3">
          <button onClick={() => setHistoryModalOpen(false)} className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 text-xs font-medium rounded-full transition-colors">
            Kapat
          </button>
        </div>
      </Modal>

      <Modal open={saveModalOpen} onClose={() => setSaveModalOpen(false)} title="Programı Kaydet" icon={Save} maxWidth="max-w-md">
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-secondary font-medium mb-1.5">Program Adı *</label>
            <input
              type="text"
              value={saveNameInput}
              onChange={(e) => setSaveNameInput(e.target.value)}
              placeholder="Örn: Yaz Programı"
              autoFocus
              className="w-full bg-card border border-border p-2.5 focus:outline-none focus:border-teal text-xs rounded-xl transition-colors"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-secondary font-medium">Kayıt Türü</label>
            <label className="flex items-center gap-2 border border-border p-2.5 rounded-xl cursor-pointer has-[:checked]:border-teal has-[:checked]:bg-sage/30">
              <input type="radio" name="saveMode" checked={saveMode === "new"} onChange={() => setSaveMode("new")} />
              <span>Yeni Program Oluştur <span className="text-stone">(mevcut programlar korunur)</span></span>
            </label>
            <label
              className={`flex items-center gap-2 border p-2.5 border-border rounded-xl ${
                history.length === 0 ? "opacity-40 cursor-not-allowed" : "cursor-pointer has-[:checked]:border-teal has-[:checked]:bg-sage/30"
              }`}
            >
              <input
                type="radio"
                name="saveMode"
                disabled={history.length === 0}
                checked={saveMode === "overwrite"}
                onChange={() => setSaveMode("overwrite")}
              />
              <span>Var Olan Programın Üzerine Yaz</span>
            </label>
            {saveMode === "overwrite" && history.length > 0 && (
              <select
                value={overwriteTargetId}
                onChange={(e) => setOverwriteTargetId(e.target.value)}
                className="w-full bg-card border border-border p-2.5 text-xs rounded-xl focus:outline-none focus:border-teal transition-colors"
              >
                {[...history].reverse().map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.name} — {formatWeekLabel(rec.weekStart)}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="pt-3 flex justify-end gap-2 border-t border-border mt-1">
            <button type="button" onClick={() => setSaveModalOpen(false)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">
              İptal
            </button>
            <button type="button" onClick={confirmSave} className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">
              Kaydet
            </button>
          </div>
        </div>
      </Modal>

      <Toast message={toast} />
      {ConfirmDialog}
    </>
  );
}
