// Deneme PDF'i ve öğrenci karne PDF'leri gerçek dosya (Blob) olarak
// saklanır — bunlar localStorage'ın boyut sınırına takılmaması için
// tarayıcının IndexedDB'sinde tutulur. Yıldan bağımsız, tek bir veritabanı
// kullanılır (exam id'ler zaten eğitim yılları arasında benzersizdir).

const DB_NAME = "dershane-files";
const DB_VERSION = 1;
const EXAM_PDF_STORE = "examPdf";
const KARNE_PDF_STORE = "karnePdf";

export interface ExamPdfRecord {
  examId: string;
  fileName: string;
  blob: Blob;
}

export interface KarnePdfRecord {
  id: string;
  examId: string;
  studentId: string;
  studentName: string;
  fileName: string;
  blob: Blob;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(EXAM_PDF_STORE)) {
        db.createObjectStore(EXAM_PDF_STORE, { keyPath: "examId" });
      }
      if (!db.objectStoreNames.contains(KARNE_PDF_STORE)) {
        const store = db.createObjectStore(KARNE_PDF_STORE, { keyPath: "id" });
        store.createIndex("examId", "examId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveExamPdf(examId: string, file: File): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(EXAM_PDF_STORE, "readwrite");
    tx.objectStore(EXAM_PDF_STORE).put({ examId, fileName: file.name, blob: file } satisfies ExamPdfRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getExamPdf(examId: string): Promise<ExamPdfRecord | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(EXAM_PDF_STORE, "readonly");
    const req = tx.objectStore(EXAM_PDF_STORE).get(examId);
    req.onsuccess = () => resolve(req.result as ExamPdfRecord | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteExamPdf(examId: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(EXAM_PDF_STORE, "readwrite");
    tx.objectStore(EXAM_PDF_STORE).delete(examId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveKarnePdf(examId: string, studentId: string, studentName: string, file: File): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KARNE_PDF_STORE, "readwrite");
    tx.objectStore(KARNE_PDF_STORE).put({
      id: `${examId}-${studentId}`,
      examId,
      studentId,
      studentName,
      fileName: file.name,
      blob: file,
    } satisfies KarnePdfRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getKarnePdfsForExam(examId: string): Promise<KarnePdfRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KARNE_PDF_STORE, "readonly");
    const index = tx.objectStore(KARNE_PDF_STORE).index("examId");
    const req = index.getAll(examId);
    req.onsuccess = () => resolve(req.result as KarnePdfRecord[]);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteKarnePdfsForExam(examId: string): Promise<void> {
  const records = await getKarnePdfsForExam(examId);
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KARNE_PDF_STORE, "readwrite");
    const store = tx.objectStore(KARNE_PDF_STORE);
    records.forEach((r) => store.delete(r.id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function downloadKarnesZip(examId: string, examName: string): Promise<number> {
  const records = await getKarnePdfsForExam(examId);
  if (records.length === 0) return 0;

  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const usedNames = new Set<string>();
  records.forEach((r) => {
    const safeName = r.studentName.trim().replace(/[\\/:*?"<>|]/g, "_") || `ogrenci-${r.studentId}`;
    let fileName = `${safeName}.pdf`;
    let n = 2;
    while (usedNames.has(fileName)) {
      fileName = `${safeName}-${n}.pdf`;
      n += 1;
    }
    usedNames.add(fileName);
    zip.file(fileName, r.blob);
  });

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlob(zipBlob, `${examName.replace(/\s+/g, "-")}-karneler.zip`);
  return records.length;
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
