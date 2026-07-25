"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, FileSpreadsheet, FileText, Upload, X } from "lucide-react";
import AccessDenied from "@/components/ui/AccessDenied";
import ColumnMappingWizard from "@/components/ui/ColumnMappingWizard";
import { classGrade, getClasses, saveUploadedExam, getStudents, totalNet } from "@/lib/data";
import { usePageAccess } from "@/lib/use-access";
import { NeedsMappingError, parseResultFile } from "@/lib/excel-parser";
import { saveExamPdf, saveKarnePdf } from "@/lib/exam-files";
import type { RawTable } from "@/lib/generic-table";
import { saveTemplate, type FieldKey } from "@/lib/import-templates";
import { addKarneRecords } from "@/lib/karne";
import { parseKarneFile, type ParsedKarne } from "@/lib/karne-parser";
import { matchByName, matchStudents } from "@/lib/student-matcher";
import type { ExamResult, ExamType, UploadResult, UploadRow } from "@/lib/types";

interface KarneEntry {
  file: File;
  parsed: ParsedKarne;
  matchedStudentId: number | null;
}

interface MappingRequest {
  fileName: string;
  table: RawTable;
  signature: string;
}

export default function DenemYuklePage() {
  const acc = usePageAccess("denemeYukle");
  const allClasses = getClasses();
  // "own" seviyesinde öğretmen yalnızca kendi kapsamındaki sınıflara sonuç yükleyebilir.
  const classes = acc.isOwn ? allClasses.filter((c) => acc.scopedClassIds.includes(c.id)) : allClasses;
  const students = getStudents();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const karneInputRef = useRef<HTMLInputElement>(null);
  const examPdfInputRef = useRef<HTMLInputElement>(null);

  const [examName, setExamName] = useState("");
  const [examDate, setExamDate] = useState(new Date().toISOString().split("T")[0]);
  const [examType, setExamType] = useState<ExamType>("TYT");
  const [classIds, setClassIds] = useState<number[]>([]);
  const [resultFiles, setResultFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [karneEntries, setKarneEntries] = useState<KarneEntry[]>([]);
  const [karneDragOver, setKarneDragOver] = useState(false);
  const [karneParsing, setKarneParsing] = useState(false);

  const [mappingRequest, setMappingRequest] = useState<MappingRequest | null>(null);

  const [examPdfFile, setExamPdfFile] = useState<File | null>(null);
  const [examPdfDragOver, setExamPdfDragOver] = useState(false);

  // Yüklenen karneler her zaman konu bazlı eşleştirme için ayrıştırılır;
  // bu switch açıksa aynı PDF'ler ayrıca olduğu gibi arşivlenir (Denemeler
  // listesinden toplu ZIP olarak tekrar indirilebilmesi için).
  const [archiveKarnes, setArchiveKarnes] = useState(true);

  const canTakeAyt = classIds.length > 0 && classIds.every((id) => classGrade(id) >= 11);

  function toggleClass(id: number) {
    setClassIds((prev) => {
      const next = prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id];
      if (next.some((c) => classGrade(c) <= 10)) setExamType("TYT");
      return next;
    });
  }

  async function processResultFiles(files: File[], classIdsForMatch: number[]) {
    setError("");
    setResult(null);
    setMappingRequest(null);
    if (files.length === 0) return;
    try {
      const rowLists: UploadRow[][] = [];
      for (const f of files) {
        try {
          rowLists.push(await parseResultFile(f));
        } catch (err) {
          if (err instanceof NeedsMappingError) {
            setMappingRequest({ fileName: f.name, table: err.table, signature: err.signature });
            return;
          }
          throw err;
        }
      }
      const rows = rowLists.flat();
      if (rows.length === 0) {
        setError("Dosyada okunabilir satır bulunamadı. Sütun başlıklarını kontrol edin (ÖğrenciNo, AdSoyad, Türkçe, Matematik, Sosyal, Fen).");
        return;
      }
      setResult(matchStudents(rows, students, classIdsForMatch));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dosya(lar) okunamadı.");
    }
  }

  function handleMappingConfirm(mapping: FieldKey[]) {
    if (!mappingRequest) return;
    saveTemplate(mappingRequest.signature, mapping, mappingRequest.fileName);
    setMappingRequest(null);
    processResultFiles(resultFiles, classIds);
  }

  function handleMappingCancel() {
    setMappingRequest(null);
    setResultFiles([]);
    setResult(null);
  }

  function handleAddResultFiles(files: File[]) {
    if (files.length === 0) return;
    const next = [...resultFiles, ...files];
    setResultFiles(next);
    processResultFiles(next, classIds);
  }

  function removeResultFile(index: number) {
    const next = resultFiles.filter((_, i) => i !== index);
    setResultFiles(next);
    if (next.length > 0) processResultFiles(next, classIds);
    else setResult(null);
  }

  async function handleAddKarneFiles(files: File[]) {
    if (files.length === 0) return;
    setKarneParsing(true);
    try {
      const parsedList = await Promise.all(files.map((f) => parseKarneFile(f)));
      const pool = result?.matched ?? [];
      const newEntries: KarneEntry[] = files.map((file, i) => {
        const parsed = parsedList[i];
        const matched = parsed.studentName
          ? matchByName(parsed.studentName, pool, (m) => m.name)
          : undefined;
        return { file, parsed, matchedStudentId: matched?.studentId ?? null };
      });
      setKarneEntries((prev) => [...prev, ...newEntries]);
    } finally {
      setKarneParsing(false);
    }
  }

  function removeKarneEntry(index: number) {
    setKarneEntries((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (!result || result.matched.length === 0) return;
    if (!examName.trim()) {
      setError("Lütfen deneme adı girin.");
      return;
    }
    if (classIds.length === 0) {
      setError("Lütfen en az bir sınıf seçin.");
      return;
    }
    setSaving(true);

    const examId = Date.now();
    const avg =
      Math.round(
        (result.matched.reduce((sum, m) => sum + totalNet(m), 0) / result.matched.length) * 10
      ) / 10;
    const classStudentCount = students.filter((s) => classIds.includes(s.classId)).length;

    const examResults: ExamResult[] = result.matched.map((m) => ({
      examId,
      studentId: m.studentId,
      turkce: m.turkce,
      matematik: m.matematik,
      sosyal: m.sosyal,
      fen: m.fen,
    }));

    saveUploadedExam(
      {
        id: examId,
        name: examName.trim(),
        date: examDate,
        type: examType,
        classIds,
        participants: `${result.matched.length} / ${Math.max(classStudentCount, result.matched.length)}`,
        avgNet: avg,
      },
      examResults
    );

    const matchedKarneEntries = karneEntries.filter((k) => k.matchedStudentId !== null);
    if (matchedKarneEntries.length > 0) {
      addKarneRecords(
        matchedKarneEntries.map((k) => ({
          examId,
          studentId: k.matchedStudentId as number,
          fileName: k.file.name,
          puan: k.parsed.puan,
          genelSira: k.parsed.genelSira,
          topics: k.parsed.topics,
        }))
      );
    }

    if (examPdfFile) {
      await saveExamPdf(examId, examPdfFile);
    }
    if (archiveKarnes && matchedKarneEntries.length > 0) {
      await Promise.all(
        matchedKarneEntries.map((k) => {
          const student = students.find((s) => s.id === k.matchedStudentId);
          return saveKarnePdf(examId, k.matchedStudentId as number, student?.name ?? "Öğrenci", k.file);
        })
      );
    }

    router.push(`/sinavlar/${examId}`);
  }

  const inputCls =
    "w-full bg-white border border-slate-300 p-2 text-xs focus:outline-none focus:border-slate-900";

  const karneMatchedCount = karneEntries.filter((k) => k.matchedStudentId !== null).length;

  if (!acc.ready) return null;
  if (acc.level === "none") return <AccessDenied />;

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white border-2 border-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <Link href="/sinavlar" className="p-1 border border-slate-300 hover:bg-slate-100 text-slate-600 transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Upload className="w-4 h-4 text-slate-900" />
            <h1 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Deneme Sonucu Yükle</h1>
          </div>
          <Link href="/sinavlar" className="text-slate-400 hover:text-slate-900 p-1">
            <X className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-slate-700 font-medium mb-1">Deneme Adı *</label>
            <input
              type="text"
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="Örn: 345 TYT Deneme 3"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-slate-700 font-medium mb-1">Tarih *</label>
            <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-slate-700 font-medium mb-1">Sınav Türü *</label>
            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value as ExamType)}
              disabled={!canTakeAyt}
              className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed`}
            >
              <option value="TYT">TYT</option>
              <option value="AYT" disabled={!canTakeAyt}>AYT</option>
            </select>
            {!canTakeAyt && (
              <p className="text-[10px] text-slate-400 mt-1">9. ve 10. sınıflar AYT&apos;ye girmez, sadece TYT seçilebilir.</p>
            )}
          </div>
          <div className="col-span-2">
            <label className="block text-slate-700 font-medium mb-1">
              Sınıf(lar) * <span className="text-slate-400 font-normal normal-case">— bir denemeye birden fazla sınıf girmiş olabilir</span>
            </label>
            <div className="border border-slate-300 p-2 grid grid-cols-2 sm:grid-cols-4 gap-1 max-h-32 overflow-y-auto scroll-area">
              {classes.map((c) => (
                <label key={c.id} className="flex items-center gap-1.5 p-2 hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={classIds.includes(c.id)}
                    onChange={() => {
                      toggleClass(c.id);
                    }}
                  />
                  <span className="text-slate-700">{c.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block text-slate-700 font-medium mb-1 text-xs">
            Deneme PDF&apos;i (Opsiyonel) <span className="text-slate-400 font-normal">— denemenin soru kitapçığı; Denemeler listesinden tekrar indirilebilir</span>
          </label>
          <div
            onDragOver={(e) => { e.preventDefault(); setExamPdfDragOver(true); }}
            onDragLeave={() => setExamPdfDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setExamPdfDragOver(false);
              const f = e.dataTransfer.files[0];
              if (f) setExamPdfFile(f);
            }}
            onClick={() => examPdfInputRef.current?.click()}
            className={`border-2 border-dashed p-4 text-center cursor-pointer transition-colors ${
              examPdfDragOver ? "border-slate-900 bg-slate-50" : "border-slate-300 hover:border-slate-500"
            }`}
          >
            <FileText className="w-6 h-6 mx-auto text-slate-400 mb-1" />
            <p className="text-xs text-slate-700 font-medium">
              {examPdfFile ? examPdfFile.name : "Deneme PDF'i seçmek için tıklayın veya sürükleyip bırakın"}
            </p>
            <p className="text-[10px] text-slate-400 mt-1">Yalnızca .pdf</p>
            <input
              ref={examPdfInputRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setExamPdfFile(f);
                e.target.value = "";
              }}
            />
          </div>
          {examPdfFile && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setExamPdfFile(null); }}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-red-600 hover:text-red-800"
            >
              <X className="w-3 h-3" />
              <span>Dosyayı kaldır</span>
            </button>
          )}
        </div>

        <div>
          <label className="block text-slate-700 font-medium mb-1 text-xs">
            Deneme Sonucu * <span className="text-slate-400 font-normal">— aynı denemeye ait birden fazla dosya (ör. farklı oturum/şube dışa aktarımları) birlikte seçilebilir</span>
          </label>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleAddResultFiles(Array.from(e.dataTransfer.files));
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
              dragOver ? "border-slate-900 bg-slate-50" : "border-slate-300 hover:border-slate-500"
            }`}
          >
            <FileSpreadsheet className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <p className="text-xs text-slate-700 font-medium">
              {resultFiles.length > 0 ? `${resultFiles.length} dosya seçildi` : "Dosya(lar) seçmek için tıklayın veya sürükleyip bırakın"}
            </p>
            <p className="text-[10px] text-slate-400 mt-1">Desteklenen formatlar: .xlsx, .xls, .csv, .pdf</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                handleAddResultFiles(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </div>
          {resultFiles.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2 text-[11px]">
              {resultFiles.map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 px-2 py-0.5 text-slate-700">
                  {f.name}
                  <button onClick={() => removeResultFile(i)} className="text-red-500 hover:text-red-700 font-bold">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 p-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {mappingRequest && (
          <ColumnMappingWizard
            fileName={mappingRequest.fileName}
            table={mappingRequest.table}
            onCancel={handleMappingCancel}
            onConfirm={handleMappingConfirm}
          />
        )}

        {result && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2 mb-2">
              Önizleme
            </h2>
            <div className="border border-slate-200 max-h-96 overflow-auto scroll-area">
              <table className="w-full text-left text-xs min-w-[500px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-mono text-slate-500 uppercase sticky top-0">
                    <th className="p-2">ÖĞR. NO</th>
                    <th className="p-2">AD SOYAD</th>
                    <th className="p-2">TÜRKÇE</th>
                    <th className="p-2">MATEMATİK</th>
                    <th className="p-2">SOSYAL</th>
                    <th className="p-2">FEN</th>
                    <th className="p-2 text-right">DURUM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.matched.map((m) => (
                    <tr key={`m-${m.studentId}`} className="hover:bg-slate-50">
                      <td className="p-2 font-mono text-slate-600">{m.schoolNo}</td>
                      <td className="p-2 font-medium text-slate-900">{m.name}</td>
                      <td className="p-2 font-mono text-slate-700">{m.turkce}</td>
                      <td className="p-2 font-mono text-slate-700">{m.matematik}</td>
                      <td className="p-2 font-mono text-slate-700">{m.sosyal}</td>
                      <td className="p-2 font-mono text-slate-700">{m.fen}</td>
                      <td className="p-2 text-right">
                        <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-mono whitespace-nowrap">
                          <CheckCircle2 className="w-3 h-3" />
                          {m.matchType === "no" ? "Eşleşti" : m.matchType === "isim" ? "İsimle eşleşti" : "Benzer isim"}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {result.unmatched.map((u, i) => (
                    <tr key={`u-${i}`} className="hover:bg-slate-50">
                      <td className="p-2 font-mono text-slate-400">{u.schoolNo === "-" ? "—" : u.schoolNo}</td>
                      <td className="p-2 font-medium text-slate-900">{u.name}</td>
                      <td className="p-2 font-mono text-slate-700">{u.turkce}</td>
                      <td className="p-2 font-mono text-slate-700">{u.matematik}</td>
                      <td className="p-2 font-mono text-slate-700">{u.sosyal}</td>
                      <td className="p-2 font-mono text-slate-700">{u.fen}</td>
                      <td className="p-2 text-right">
                        <span
                          title={u.reason}
                          className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-mono whitespace-nowrap"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          Kayıtlı değil
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-600 mt-2 font-mono">
              Toplam: {result.matched.length + result.unmatched.length} öğrenci, {result.matched.length}&apos;i eşleşti,{" "}
              {result.unmatched.length}&apos;i bulunamadı
            </p>
          </div>
        )}

        {result && result.matched.length > 0 && (
          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-slate-700 font-medium text-xs">
                Öğrenci Karneleri (Opsiyonel) <span className="text-slate-400 font-normal">— her öğrenci için ayrı bir PDF; isim ile otomatik eşleştirilir</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer shrink-0 ml-3">
                <span className="text-[11px] text-slate-600 font-medium whitespace-nowrap">Karneleri arşivle</span>
                <span
                  onClick={() => setArchiveKarnes((v) => !v)}
                  className={`relative inline-flex h-4 w-7 items-center transition-colors cursor-pointer ${
                    archiveKarnes ? "bg-slate-900" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform bg-white transition-transform ${
                      archiveKarnes ? "translate-x-3.5" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </label>
            </div>
            <p className="text-[10px] text-slate-400 mb-1.5">
              {archiveKarnes
                ? "Açık: bu karneler, konu eşleştirmenin yanı sıra olduğu gibi arşivlenir ve Denemeler listesinden toplu ZIP olarak tekrar indirilebilir."
                : "Kapalı: bu karneler yalnızca konu eşleştirme için kullanılır, PDF olarak saklanmaz."}
            </p>
            <div
              onDragOver={(e) => { e.preventDefault(); setKarneDragOver(true); }}
              onDragLeave={() => setKarneDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setKarneDragOver(false);
                handleAddKarneFiles(Array.from(e.dataTransfer.files));
              }}
              onClick={() => karneInputRef.current?.click()}
              className={`border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
                karneDragOver ? "border-slate-900 bg-slate-50" : "border-slate-300 hover:border-slate-500"
              }`}
            >
              <FileText className="w-7 h-7 mx-auto text-slate-400 mb-1.5" />
              <p className="text-xs text-slate-700 font-medium">
                {karneParsing
                  ? "Karneler ayrıştırılıyor..."
                  : karneEntries.length > 0
                  ? `${karneEntries.length} karne dosyası seçildi`
                  : "Karne PDF'lerini seçmek için tıklayın veya sürükleyip bırakın"}
              </p>
              <p className="text-[10px] text-slate-400 mt-1">Yalnızca .pdf</p>
              <input
                ref={karneInputRef}
                type="file"
                accept=".pdf"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleAddKarneFiles(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
            </div>

            {karneEntries.length > 0 && (
              <div className="border border-slate-200 mt-2 overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[420px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-mono text-slate-500 uppercase">
                      <th className="p-2">DOSYA</th>
                      <th className="p-2">ALGILANAN İSİM</th>
                      <th className="p-2">KONU SATIRI</th>
                      <th className="p-2">EŞLEŞME</th>
                      <th className="p-2 text-right">İŞLEM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {karneEntries.map((k, i) => {
                      const matchedStudent = students.find((s) => s.id === k.matchedStudentId);
                      return (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="p-2 text-slate-600">{k.file.name}</td>
                          <td className="p-2 font-medium text-slate-900">{k.parsed.studentName ?? "-"}</td>
                          <td className="p-2 font-mono text-slate-600">{k.parsed.topics.length}</td>
                          <td className="p-2">
                            {matchedStudent ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-mono">
                                <CheckCircle2 className="w-3 h-3" />
                                {matchedStudent.name}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-mono">
                                <AlertTriangle className="w-3 h-3" />
                                Eşleşmedi
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-right">
                            <button onClick={() => removeKarneEntry(i)} className="text-red-600 hover:text-red-800 text-[11px] font-medium">
                              Kaldır
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="text-[11px] text-slate-500 p-2 border-t border-slate-100 font-mono">
                  {karneMatchedCount} / {karneEntries.length} karne öğrenciyle eşleşti
                </p>
              </div>
            )}
          </div>
        )}

        <div className="pt-2 flex justify-end gap-2 border-t border-slate-100 text-xs">
          <Link href="/sinavlar" className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">
            İptal
          </Link>
          <button
            onClick={handleSave}
            disabled={!result || result.matched.length === 0 || saving}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{saving ? "Kaydediliyor..." : "Yükle ve Kaydet"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
