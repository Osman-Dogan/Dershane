// Bilinmeyen sınav sonucu dosya şablonları için öğretmenin bir kez yaptığı
// sütun eşleştirmesini hatırlayan basit bir "şablon hafızası". Gerçek bir
// öğrenme/AI değil — aynı kaynağın (aynı sütun başlıklarına sahip) sonraki
// yüklemelerinde sihirbazı bir daha sormamak için kullanılır.

export type FieldKey = "schoolNo" | "name" | "turkce" | "matematik" | "sosyal" | "fen" | "ignore";

export const FIELD_LABELS: Record<FieldKey, string> = {
  schoolNo: "Okul No",
  name: "Ad Soyad",
  turkce: "Türkçe",
  matematik: "Matematik",
  sosyal: "Sosyal",
  fen: "Fen",
  ignore: "Kullanılmayacak",
};

export interface ImportTemplate {
  signature: string;
  label: string;
  mapping: FieldKey[];
  createdAt: string;
}

const STORAGE_KEY = "dershane-import-templates";
export const IMPORT_TEMPLATES_EVENT = "dershane-import-templates-updated";

export function getTemplates(): ImportTemplate[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ImportTemplate[]) : [];
  } catch {
    return [];
  }
}

function saveAll(list: ImportTemplate[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(IMPORT_TEMPLATES_EVENT));
}

export function getTemplateBySignature(signature: string): ImportTemplate | undefined {
  return getTemplates().find((t) => t.signature === signature);
}

export function saveTemplate(signature: string, mapping: FieldKey[], label: string) {
  const existing = getTemplates().filter((t) => t.signature !== signature);
  saveAll([...existing, { signature, mapping, label, createdAt: new Date().toISOString() }]);
}

export function deleteTemplate(signature: string) {
  saveAll(getTemplates().filter((t) => t.signature !== signature));
}

function normalizeHeaderText(h: string): string {
  const TR_MAP: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  return h
    .toLocaleLowerCase("tr")
    .split("")
    .map((ch) => TR_MAP[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]/g, "");
}

export function computeSignature(headers: string[]): string {
  return headers.map(normalizeHeaderText).join("|");
}
