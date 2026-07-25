import * as XLSX from "xlsx";
import Papa from "papaparse";
import { extractPdfPageLines } from "./pdf-text";

export interface RawTable {
  headers: string[];
  rows: string[][];
}

// Bilinen sütun başlıklarıyla eşleşmeyen dosyalar için ham (header + satırlar)
// bir tablo çıkarır — sütun eşleştirme sihirbazının önizlemesinde kullanılır.
export async function extractGenericTable(file: File): Promise<RawTable | null> {
  const ext = file.name.split(".").pop()?.toLocaleLowerCase("tr");

  if (ext === "csv") {
    const text = await file.text();
    const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
    const data = parsed.data;
    if (!data || data.length < 2) return null;
    const headers = data[0].map((h) => String(h ?? "").trim());
    const rows = data.slice(1).map((r) => headers.map((_, i) => String(r[i] ?? "").trim()));
    return { headers, rows };
  }

  if (ext === "xlsx" || ext === "xls") {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 }) as unknown[][];
    if (data.length < 2) return null;
    const headers = data[0].map((h) => String(h ?? "").trim());
    const rows = data
      .slice(1)
      .filter((r) => r.some((c) => String(c ?? "").trim() !== ""))
      .map((r) => headers.map((_, i) => String(r[i] ?? "").trim()));
    return { headers, rows };
  }

  if (ext === "pdf") {
    const lines = await extractPdfPageLines(file);

    // En sık tekrarlanan sütun sayısına sahip satırları "veri satırı" kabul et;
    // hemen üstündeki (aynı sütun sayısına sahip) satırı başlık olarak kullan.
    const counts = new Map<number, number>();
    for (const line of lines) {
      if (line.length < 2) continue;
      counts.set(line.length, (counts.get(line.length) ?? 0) + 1);
    }
    let modeCount = 0;
    let modeFreq = 0;
    for (const [count, freq] of counts) {
      if (freq > modeFreq) {
        modeFreq = freq;
        modeCount = count;
      }
    }
    if (modeCount < 2 || modeFreq < 3) return null;

    const dataLineIdxs: number[] = [];
    lines.forEach((line, i) => {
      if (line.length === modeCount) dataLineIdxs.push(i);
    });
    const firstDataIdx = dataLineIdxs[0];
    const headerIdx = firstDataIdx > 0 && lines[firstDataIdx - 1].length === modeCount ? firstDataIdx - 1 : -1;
    const headers =
      headerIdx >= 0
        ? lines[headerIdx].map((t) => t.str)
        : Array.from({ length: modeCount }, (_, i) => `Sütun ${i + 1}`);

    const dataIdxs = headerIdx >= 0 ? dataLineIdxs.filter((i) => i !== headerIdx) : dataLineIdxs;
    const rows = dataIdxs.map((i) => lines[i].map((t) => t.str));
    return { headers, rows };
  }

  return null;
}
