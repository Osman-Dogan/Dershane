export interface PdfLineItem {
  x: number;
  str: string;
}
export type PdfLine = PdfLineItem[];

// PDF'te tablo hücreleri ayrı metin parçaları olarak gelir; aynı satırdaki
// parçaları y koordinatına göre gruplayıp x'e göre soldan sağa sıralıyoruz.
export async function extractPdfPageLines(file: File): Promise<PdfLine[]> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const lines: PdfLine[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const byLine = new Map<number, PdfLine>();

    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5]);
      const arr = byLine.get(y) ?? [];
      arr.push({ x: item.transform[4], str: item.str.trim() });
      byLine.set(y, arr);
    }

    const sortedYs = [...byLine.keys()].sort((a, b) => b - a);
    for (const y of sortedYs) {
      lines.push(byLine.get(y)!.sort((a, b) => a.x - b.x));
    }
  }

  return lines;
}

export function lineText(line: PdfLine): string {
  return line.map((p) => p.str).join(" ").replace(/\s+/g, " ").trim();
}

export async function extractPdfLines(file: File): Promise<string[]> {
  return (await extractPdfPageLines(file)).map(lineText);
}

// Bazı karne/sonuç belgesi PDF'leri sayfayı iki sütun halinde (ör. sol özet
// tablosu + sağ konu analizi tablosu) yan yana basar. Bu düzende aynı satırın
// metin ve sayı parçaları birkaç birimlik font taban çizgisi (baseline) farkı
// yüzünden y koordinatı olarak birebir eşleşmeyebilir, üstelik iki tablo aynı
// y aralığını paylaştığı için basit "aynı y = aynı satır" gruplaması iki
// tablonun içeriğini birbirine karıştırır. Bunun yerine PDF içerik akışındaki
// orijinal sırayı koruyup (çoğu rapor motoru bir tabloyu tam bitirip diğerine
// geçer) sadece küçük bir y toleransıyla satır kümeliyoruz.
export async function extractPdfStreamLines(file: File, yTolerance = 6): Promise<string[]> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const lines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    let rowY: number | null = null;
    let row: PdfLineItem[] = [];
    const flush = () => {
      if (row.length > 0) lines.push(lineText([...row].sort((a, b) => a.x - b.x)));
      row = [];
    };

    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const y = item.transform[5];
      if (rowY === null || Math.abs(y - rowY) > yTolerance) {
        flush();
        rowY = y;
      }
      row.push({ x: item.transform[4], str: item.str.trim() });
    }
    flush();
  }

  return lines;
}
