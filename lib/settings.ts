import { createClient } from "./supabase/client";
import { getSession } from "./session";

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

export const SETTINGS_EVENT = "dershane-settings-updated";

export const DEFAULT_SETTINGS: Settings = {
  kurumAdi: "Dershane",
  adres: "",
  telefon: "",
  eposta: "",
  web: "",
  egitimYili: "",
  donemBaslangic: "",
  donemBitis: "",
  tema: "",
  dil: "tr",
};

let settingsCache: Settings = DEFAULT_SETTINGS;
let settingsCacheSchoolId: string | null = null;
let settingsFetchedAt = 0;
const SETTINGS_CACHE_TTL_MS = 30000;

interface SettingsRow {
  kurum_adi: string | null;
  adres: string | null;
  telefon: string | null;
  eposta: string | null;
  web: string | null;
  egitim_yili: string | null;
  donem_baslangic: string | null;
  donem_bitis: string | null;
  tema: string | null;
  dil: string | null;
  logo_path: string | null;
}

function rowToSettings(r: SettingsRow): Settings {
  return {
    kurumAdi: r.kurum_adi ?? DEFAULT_SETTINGS.kurumAdi,
    adres: r.adres ?? "",
    telefon: r.telefon ?? "",
    eposta: r.eposta ?? "",
    web: r.web ?? "",
    egitimYili: r.egitim_yili ?? "",
    donemBaslangic: r.donem_baslangic ?? "",
    donemBitis: r.donem_bitis ?? "",
    tema: r.tema ?? "",
    dil: r.dil ?? "tr",
    logo: r.logo_path ?? undefined,
  };
}

const SETTINGS_COLUMNS = "kurum_adi, adres, telefon, eposta, web, egitim_yili, donem_baslangic, donem_bitis, tema, dil, logo_path";

// Sidebar gibi bazı yerler kurum adını senkron render sırasında gösterir —
// bu önbellek getSettings() her çağrıldığında tazelenir (bkz. lib/data.ts
// classesCache ile aynı desen).
export function getSettingsSync(): Settings {
  return settingsCache;
}

export async function getSettings(): Promise<Settings> {
  const session = getSession();
  if (!session?.schoolId) return settingsCache;
  const fresh =
    settingsCacheSchoolId === session.schoolId && Date.now() - settingsFetchedAt < SETTINGS_CACHE_TTL_MS;
  if (fresh) return settingsCache;
  const supabase = createClient();
  const { data, error } = await supabase
    .from("settings")
    .select(SETTINGS_COLUMNS)
    .eq("school_id", session.schoolId)
    .maybeSingle();
  if (error || !data) return settingsCache;
  settingsCache = rowToSettings(data as unknown as SettingsRow);
  settingsCacheSchoolId = session.schoolId;
  settingsFetchedAt = Date.now();
  return settingsCache;
}

export async function saveSettings(settings: Settings): Promise<void> {
  const session = getSession();
  if (!session?.schoolId) return;
  const supabase = createClient();
  const { error } = await supabase.from("settings").upsert(
    {
      school_id: session.schoolId,
      kurum_adi: settings.kurumAdi,
      adres: settings.adres,
      telefon: settings.telefon,
      eposta: settings.eposta,
      web: settings.web,
      egitim_yili: settings.egitimYili,
      donem_baslangic: settings.donemBaslangic,
      donem_bitis: settings.donemBitis,
      tema: settings.tema,
      dil: settings.dil,
    },
    { onConflict: "school_id" }
  );
  if (error) throw new Error(error.message);
  settingsCache = settings;
  settingsCacheSchoolId = session.schoolId;
  settingsFetchedAt = Date.now();
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}
