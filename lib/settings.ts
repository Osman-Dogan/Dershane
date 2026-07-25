import settingsJson from "@/data/settings.json";

export interface Settings {
  kurumAdi: string;
  adres: string;
  telefon: string;
  eposta: string;
  web: string;
  egitimYili: string;
  donemBaslangic: string;
  donemBitis: string;
  tema: string;
  dil: string;
  logo?: string;
}

const STORAGE_KEY = "dershane-settings";
export const SETTINGS_EVENT = "dershane-settings-updated";

export function getSettings(): Settings {
  if (typeof window === "undefined") return settingsJson as Settings;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return settingsJson as Settings;
    return { ...(settingsJson as Settings), ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return settingsJson as Settings;
  }
}

export function saveSettings(settings: Settings) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}
