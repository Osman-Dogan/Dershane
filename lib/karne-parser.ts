import { extractPdfStreamLines } from "./pdf-text";
import type { KarneTopicRow } from "./karne";

export interface ParsedKarne {
  studentName: string | null;
  puan?: number;
  genelSira?: number;
  topics: KarneTopicRow[];
}

// NOT: Bu ayrıştırıcı, "Sınav Sonuç Belgesi / Karne" tarzı PDF'ler için elle
// yazılmış, en-iyi-çaba (best-effort) bir metin ayrıştırıcısıdır. Farklı sınav
// firmalarının karne şablonları birbirinden çok farklı olabilir; bu yüzden
// burada x/y koordinat bazlı değil, satır metnine dayalı esnek bir yaklaşım
// kullanılıyor. Öğrenci adı bulunamazsa veya konu satırları ayrıştırılamazsa
// karne yine de kaydedilir (sadece eşleştirme için isim, varsa da konu listesi
// boş kalır) — sistemin çökmemesi/öğretmeni engellememesi önceliklidir.
// Farklı şablonların otomatik algılanması (öğretmenin örnek yükleyip sistemin
// öğrenmesi) ayrı bir adımda ele alınacak.

const NAME_BLACKLIST = new Set([
  "SINAV", "SONUÇ", "SONUC", "BELGESİ", "BELGESI", "TYT", "AYT", "YKS",
  "DENEME", "MERKEZİ", "MERKEZI", "OTURUM", "DERSLERE", "GÖRE", "GORE",
  "BAŞARI", "BASARI", "ANALİZİ", "ANALIZI", "ÖĞRENCİ", "OGRENCI", "NUMARA",
  "SINIF", "PUAN", "TÜRÜ", "TURU", "GENEL", "ORT", "ORT.", "DERECELER",
  "KATILIMLAR", "TOPLAM", "SORU", "DOĞRU", "DOGRU", "YANLIŞ", "YANLIS",
  "NET", "CEVAP", "ANAHTARI", "KURUM", "İLÇE", "ILCE", "İL", "IL",
]);

const KNOWN_DERS_HEADERS = new Set([
  "Türkçe", "Matematik-1", "Matematik", "Tarih-1", "Tarih-2", "Coğrafya-1", "Coğrafya-2",
  "Felsefe", "Din Kül. ve Ahl. Bil.", "Felsefe (Seçmeli)", "Fizik", "Kimya", "Biyoloji",
  "Geometri", "Edebiyat",
]);

// Öğrenci adı genelde "AD SOYAD 1234 9-A" gibi okul no/sınıf ekleriyle aynı
// satırda gelir; bu yüzden satırın tamamını değil, baştaki büyük harfli
// kelime dizisini yakalayıp geri kalanını (no, sınıf, tire vb.) yok sayıyoruz.
const NAME_PREFIX = /^([A-ZÇĞİÖŞÜ]{2,}(?:\s+[A-ZÇĞİÖŞÜ]{2,}){1,4})(?=\s|$)/;

function looksLikeName(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const match = trimmed.match(NAME_PREFIX);
  if (!match) return null;
  const words = match[1].split(/\s+/);
  if (words.some((w) => NAME_BLACKLIST.has(w))) return null;
  return match[1];
}

function findStudentName(lines: string[]): string | null {
  for (const line of lines.slice(0, 60)) {
    const name = looksLikeName(line);
    if (name) return toTitleCase(name);
  }
  return null;
}

function toTitleCase(name: string): string {
  const TR_LOWER: Record<string, string> = { I: "ı", İ: "i" };
  return name
    .toLocaleLowerCase("tr")
    .split(" ")
    .map((w) => (w.length > 0 ? (TR_LOWER[w[0].toLocaleUpperCase("tr")] ?? w[0].toLocaleUpperCase("tr")) + w.slice(1) : w))
    .join(" ");
}

const TOPIC_ROW = /^(.+?)\s+(\d+)\s+(\d+)\s+(\d+)(?:\s+(\d+))?\s+(\d{1,3})$/;

// "Konu / Ders Analizi" tablolarında ders toplam satırı genelde sınav türü
// öneki ile gelir (ör. "TYT Türkçe 40 22 16 55"), ders adı ve alt konu
// satırlarıyla aynı sütun şeklini paylaşır. Bunu KNOWN_DERS_HEADERS listesine
// bağlı kalmadan genel olarak yakalıyoruz — böylece her sınav firmasının
// kendi ders adlandırması otomatik tanınır.
const DERS_TOTAL_ROW = /^(?:TYT|AYT)\s+(.+?)\s+(\d+)\s+(\d+)\s+(\d+)(?:\s+(\d+))?\s+(\d{1,3})$/i;

function parseTopicRows(lines: string[]): KarneTopicRow[] {
  const rows: KarneTopicRow[] = [];
  let currentDers = "";

  // İki sütunlu şablonlarda (bkz. extractPdfStreamLines) sol taraftaki özet
  // tablosunun satırları da "isim + sayılar" şekline rastgele uyabiliyor ve
  // yanlış konu satırı gibi algılanabiliyor. Belgede "Konu ... Analiz(i)"
  // başlığı varsa, ondan ÖNCEKİ hiçbir satırı konu ayrıştırmasına dahil etme.
  const sectionStart = lines.findIndex((l) => /konu/i.test(l) && /analiz/i.test(l));
  const relevant = sectionStart >= 0 ? lines.slice(sectionStart + 1) : lines;

  for (const raw of relevant) {
    const line = raw.trim();
    if (!line) continue;

    if (KNOWN_DERS_HEADERS.has(line)) {
      currentDers = line;
      continue;
    }

    const totalMatch = line.match(DERS_TOTAL_ROW);
    if (totalMatch) {
      // Dar sütunlarda çok haneli sayılar (ör. "40") satır kaymasıyla iki
      // parçaya bölünüp isim grubuna sızabiliyor; sondaki sayı kalıntılarını at.
      currentDers = totalMatch[1].trim().replace(/(?:\s+\d+)+$/, "").trim();
      continue;
    }

    const match = line.match(TOPIC_ROW);
    if (!match || !currentDers) continue;

    const konu = match[1].trim();
    const basari = parseInt(match[6], 10);
    if (konu.length < 3 || Number.isNaN(basari) || basari < 0 || basari > 100) continue;
    // Başlık/özet satırlarını (ör. "Toplam", ders adının kendisi) dışarıda bırak.
    if (/^toplam$/i.test(konu) || KNOWN_DERS_HEADERS.has(konu)) continue;

    rows.push({ ders: currentDers, konu, basari });
  }

  return rows;
}

function findPuanAndSira(lines: string[]): { puan?: number; genelSira?: number } {
  let puan: number | undefined;
  let genelSira: number | undefined;
  for (const line of lines) {
    const puanMatch = line.match(/(\d{2,3}[.,]\d{2,3})/);
    if (!puan && puanMatch && /puan/i.test(line)) {
      puan = parseFloat(puanMatch[1].replace(",", "."));
    }
    // "TYT 240,678 212,510 ..." gibi puan türü ile başlayan özet satırları.
    if (!puan) {
      const rowMatch = line.match(/^(?:TYT|AYT|YKS)\s+(\d{2,3}[.,]\d{2,3})/i);
      if (rowMatch) puan = parseFloat(rowMatch[1].replace(",", "."));
    }
    const genelMatch = line.match(/genel[^0-9]{0,10}(\d{1,7})/i);
    if (!genelSira && genelMatch) {
      genelSira = parseInt(genelMatch[1], 10);
    }
  }
  return { puan, genelSira };
}

export async function parseKarneFile(file: File): Promise<ParsedKarne> {
  const lines = await extractPdfStreamLines(file);
  const studentName = findStudentName(lines);
  const topics = parseTopicRows(lines);
  const { puan, genelSira } = findPuanAndSira(lines);
  return { studentName, puan, genelSira, topics };
}
