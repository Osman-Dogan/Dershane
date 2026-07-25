import * as XLSX from "xlsx";
import Papa from "papaparse";
import { extractGenericTable, type RawTable } from "./generic-table";
import { computeSignature, getTemplateBySignature, type FieldKey } from "./import-templates";
import { extractPdfLines, extractPdfPageLines, type PdfLine, type PdfLineItem } from "./pdf-text";
import type { UploadRow } from "./types";

// Bilinen hiçbir ayrıştırıcı/kaydedilmiş şablon eşleşmediğinde fırlatılır;
// çağıran taraf (yükleme sayfası) bunu yakalayıp sütun eşleştirme sihirbazını
// açmalıdır — bkz. lib/generic-table.ts, lib/import-templates.ts.
export class NeedsMappingError extends Error {
  table: RawTable;
  signature: string;

  constructor(table: RawTable, signature: string) {
    super("Bu dosya şablonu tanınmadı, sütun eşleştirmesi gerekiyor.");
    this.name = "NeedsMappingError";
    this.table = table;
    this.signature = signature;
  }
}

export function applyImportTemplate(table: RawTable, mapping: FieldKey[]): UploadRow[] {
  const idxFor = (key: FieldKey) => mapping.findIndex((m) => m === key);
  const schoolNoIdx = idxFor("schoolNo");
  const nameIdx = idxFor("name");
  const turkceIdx = idxFor("turkce");
  const matematikIdx = idxFor("matematik");
  const sosyalIdx = idxFor("sosyal");
  const fenIdx = idxFor("fen");

  return table.rows
    .map((row) => ({
      schoolNo: schoolNoIdx >= 0 ? (row[schoolNoIdx] ?? "").trim() : "",
      name: nameIdx >= 0 ? (row[nameIdx] ?? "").trim() : "",
      turkce: turkceIdx >= 0 ? toNumber(row[turkceIdx]) : 0,
      matematik: matematikIdx >= 0 ? toNumber(row[matematikIdx]) : 0,
      sosyal: sosyalIdx >= 0 ? toNumber(row[sosyalIdx]) : 0,
      fen: fenIdx >= 0 ? toNumber(row[fenIdx]) : 0,
    }))
    .filter((r) => r.schoolNo !== "" || r.name !== "");
}

type RawRow = Record<string, unknown>;

function toNumber(value: unknown): number {
  if (typeof value === "number") return value;
  const n = parseFloat(String(value ?? "").replace(",", "."));
  return Number.isNaN(n) ? 0 : n;
}

function pick(row: RawRow, keys: string[]): unknown {
  const normalized: Record<string, unknown> = {};
  for (const k of Object.keys(row)) {
    normalized[k.toLocaleLowerCase("tr").replace(/[\s._-]/g, "")] = row[k];
  }
  for (const key of keys) {
    const v = normalized[key];
    if (v !== undefined && v !== null && String(v).trim() !== "") return v;
  }
  return "";
}

function mapRow(row: RawRow): UploadRow {
  return {
    schoolNo: String(pick(row, ["öğrencino", "ogrencino", "okulno", "no", "numara"])).trim(),
    name: String(pick(row, ["adsoyad", "ad", "isim", "öğrenci", "ogrenci"])).trim(),
    turkce: toNumber(pick(row, ["türkçe", "turkce", "tr"])),
    matematik: toNumber(pick(row, ["matematik", "mat"])),
    sosyal: toNumber(pick(row, ["sosyal", "sos"])),
    fen: toNumber(pick(row, ["fen"])),
  };
}

// ===== "Net Listesi" formatı (ör. Halk Eğitim Merkezi / OKUL TYT NET LİSTESİ) =====
// Bu raporlarda her öğrenci satırında ders başına Doğru/Yanlış/Net üçlüsü bulunur
// (Türkçe, Tarih-1, Coğrafya-1, Felsefe, ... , Matematik-1, Fizik, Kimya, Biyoloji, Toplam).
// Sıfır alınan dersler tabloda tamamen atlanır, bu yüzden sütun sayısı satırdan
// satıra değişir — bu yüzden sıralı alan sayımı yerine başlık satırındaki
// sütunların x koordinatına göre eşleştirme yapıyoruz.
const NUM_TOKEN = /^-?\d+(?:[.,]\d+)?$/;
const CLASS_CODE = /^-[A-Za-zÇĞİÖŞÜçğıöşü]+$/;
const NET_TOKEN = /^-?\d+,\d{2}$/;

type SubjectGroup = "turkce" | "matematik" | "sosyal" | "fen" | "toplam";

function classifySubject(name: string): SubjectGroup {
  const n = name.toLocaleLowerCase("tr");
  if (n.includes("türkçe") || n.includes("turkce")) return "turkce";
  if (n.includes("matemat") || n.includes("geometri")) return "matematik";
  if (n.includes("fizik") || n.includes("kimya") || n.includes("biyoloji") || n.includes("fen")) return "fen";
  return "sosyal";
}

function findNetListesiColumns(lines: PdfLine[], dynIdx: number): { x: number; group: SubjectGroup }[] | null {
  const dynLine = lines[dynIdx];
  const subjectLine = lines[dynIdx - 1];
  if (!subjectLine || dynLine.length < 8) return null;

  const dynTokens = dynLine.map((t) => t.str);
  const isDynHeader =
    dynTokens.length >= 8 &&
    dynTokens[dynTokens.length - 2] === "Puan" &&
    dynTokens[dynTokens.length - 1] === "Genel" &&
    dynTokens.slice(0, -2).every((t, idx) => t === ["D", "Y", "N"][idx % 3]);
  if (!isDynHeader) return null;

  const subjectTokens = subjectLine.map((t) => t.str);
  const realSubjectCount = subjectTokens.length - 2; // son ikisi "Toplam" ve "TYT"/"AYT"
  if (realSubjectCount < 1 || realSubjectCount * 3 + 3 + 2 !== dynLine.length) return null;

  const columns: { x: number; group: SubjectGroup }[] = [];
  for (let s = 0; s < realSubjectCount; s++) {
    columns.push({ x: dynLine[s * 3 + 2].x, group: classifySubject(subjectTokens[s]) });
  }
  columns.push({ x: dynLine[realSubjectCount * 3 + 2].x, group: "toplam" });
  return columns;
}

function tryParseNetListesiRow(line: PdfLine, columns: { x: number; group: SubjectGroup }[]): UploadRow | null {
  if (line.length < 4) return null;
  if (!/^\d+$/.test(line[0].str)) return null; // Sıra
  if (!/^\d+$/.test(line[1].str)) return null; // Ö.No
  const schoolNoRaw = line[1].str;

  let idx = 2;
  const nameParts: string[] = [];
  while (idx < line.length && !NUM_TOKEN.test(line[idx].str)) {
    if (!CLASS_CODE.test(line[idx].str)) nameParts.push(line[idx].str);
    idx++;
  }
  const name = nameParts.join(" ").trim();
  if (!name) return null;

  const netTokens: PdfLineItem[] = [];
  for (; idx < line.length; idx++) {
    if (NET_TOKEN.test(line[idx].str)) netTokens.push(line[idx]);
  }
  if (netTokens.length === 0) return null;

  const sums: Record<string, number> = { turkce: 0, matematik: 0, sosyal: 0, fen: 0 };
  let colIdx = 0;
  for (const tok of netTokens) {
    while (colIdx < columns.length - 1 && Math.abs(columns[colIdx + 1].x - tok.x) < Math.abs(columns[colIdx].x - tok.x)) {
      colIdx++;
    }
    const group = columns[colIdx].group;
    if (group !== "toplam") sums[group] += toNumber(tok.str);
    colIdx++;
  }

  return {
    schoolNo: schoolNoRaw === "0" ? "" : schoolNoRaw,
    name,
    turkce: sums.turkce,
    matematik: sums.matematik,
    sosyal: sums.sosyal,
    fen: sums.fen,
  };
}

async function parseNetListesiPdf(file: File): Promise<UploadRow[] | null> {
  const lines = await extractPdfPageLines(file);
  let columns: { x: number; group: SubjectGroup }[] | null = null;
  let detected = false;
  const rows: UploadRow[] = [];

  for (let i = 0; i < lines.length; i++) {
    const found = findNetListesiColumns(lines, i);
    if (found) {
      columns = found;
      detected = true;
      continue;
    }
    if (!columns) continue;
    const row = tryParseNetListesiRow(lines[i], columns);
    if (row) rows.push(row);
  }

  return detected ? rows : null;
}

// Satır sonunda 4 ondalıklı sayı (Türkçe, Matematik, Sosyal, Fen) ve öncesinde
// isim (opsiyonel okul no ile) bekleniyor. Düzenli tablo yapısı olmayan PDF'lerde
// bazı satırlar eşleşmeyebilir; bu satırlar sessizce atlanır.
const PDF_ROW_PATTERN =
  /^(\d{2,})?\s*([A-Za-zÇĞİÖŞÜçğıöşü][A-Za-zÇĞİÖŞÜçğıöşü.\s]{2,}?)\s+(\d{1,3}(?:[.,]\d+)?)\s+(\d{1,3}(?:[.,]\d+)?)\s+(\d{1,3}(?:[.,]\d+)?)\s+(\d{1,3}(?:[.,]\d+)?)\s*$/;

async function parsePdfRows(file: File): Promise<UploadRow[]> {
  const lines = await extractPdfLines(file);
  const rows: UploadRow[] = [];

  for (const line of lines) {
    const match = line.match(PDF_ROW_PATTERN);
    if (!match) continue;
    const [, schoolNo, name, turkce, matematik, sosyal, fen] = match;
    rows.push({
      schoolNo: schoolNo ?? "",
      name: name.trim(),
      turkce: toNumber(turkce),
      matematik: toNumber(matematik),
      sosyal: toNumber(sosyal),
      fen: toNumber(fen),
    });
  }

  return rows;
}

async function tryKnownParsers(file: File, ext: string): Promise<UploadRow[] | null> {
  if (ext === "pdf") {
    const netListesiRows = await parseNetListesiPdf(file);
    if (netListesiRows && netListesiRows.length > 0) return netListesiRows;
    if (netListesiRows === null) {
      const rows = await parsePdfRows(file);
      if (rows.length > 0) return rows;
    }
    return null;
  }

  let rows: RawRow[];
  if (ext === "csv") {
    const text = await file.text();
    const parsed = Papa.parse<RawRow>(text, { header: true, skipEmptyLines: true });
    rows = parsed.data;
  } else if (ext === "xlsx" || ext === "xls") {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json<RawRow>(sheet);
  } else {
    throw new Error("Desteklenmeyen dosya formatı. Lütfen .xlsx, .xls, .csv veya .pdf yükleyin.");
  }

  const mapped = rows.map(mapRow).filter((r) => r.schoolNo !== "" || r.name !== "");
  return mapped.length > 0 ? mapped : null;
}

export async function parseResultFile(file: File): Promise<UploadRow[]> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  const known = await tryKnownParsers(file, ext);
  if (known) return known;

  // Bilinen hiçbir başlık/şablon eşleşmedi — ham tabloyu çıkarıp daha önce
  // kaydedilmiş bir sütun eşleştirmesi var mı diye bak; yoksa çağırana
  // (yükleme sayfasına) eşleştirme sihirbazını açması için haber ver.
  const table = await extractGenericTable(file);
  if (!table) {
    throw new Error(
      ext === "pdf"
        ? "PDF içinden tablo satırları okunamadı. Sonuç alamazsanız lütfen .xlsx/.csv olarak yükleyin."
        : "Dosyada okunabilir satır bulunamadı. Sütun başlıklarını kontrol edin (ÖğrenciNo, AdSoyad, Türkçe, Matematik, Sosyal, Fen)."
    );
  }

  const signature = computeSignature(table.headers);
  const template = getTemplateBySignature(signature);
  if (template) {
    const applied = applyImportTemplate(table, template.mapping);
    if (applied.length > 0) return applied;
  }

  throw new NeedsMappingError(table, signature);
}
