// Bu uygulamanın bir sunucu/veritabanı katmanı yok (tüm veri localStorage'da
// tutulur), bu yüzden "otomatik günlük yedekleme" burada gerçek anlamda
// istemci tarafında bir mekanizma olarak uygulanır: günde bir kez tüm
// dershane-* verisinin bir anlık görüntüsü (snapshot) alınır ve ayrı bir
// localStorage anahtarında saklanır; kullanıcı bunu istediği an gerçek bir
// dosya olarak (tarayıcı depolamasının dışına) indirebilir. Her deneme
// (başarılı/başarısız) yedekleme_log'a kaydedilir.

export interface YedeklemeLogKaydi {
  id: number;
  tarih: string; // ISO tarih-saat
  durum: "basarili" | "basarisiz";
  hata?: string;
}

export const YEDEKLEME_EVENT = "dershane-yedekleme-updated";

const LOG_KEY = "dershane-yedekleme-log";
const SNAPSHOT_KEY = "dershane-yedek-son";
const SON_YEDEK_TARIHI_KEY = "dershane-son-yedek-tarihi"; // YYYY-MM-DD — günde bir kez tetiklenmesi için

interface YedekSnapshot {
  alinmaTarihi: string;
  veri: Record<string, string>;
}

function bugunISO(): string {
  return new Date().toISOString().split("T")[0];
}

export function getYedeklemeLog(): YedeklemeLogKaydi[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    const list = raw ? (JSON.parse(raw) as YedeklemeLogKaydi[]) : [];
    return [...list].sort((a, b) => b.tarih.localeCompare(a.tarih));
  } catch {
    return [];
  }
}

function logEkle(entry: Omit<YedeklemeLogKaydi, "id">) {
  const list: YedeklemeLogKaydi[] = (() => {
    try {
      const raw = window.localStorage.getItem(LOG_KEY);
      return raw ? (JSON.parse(raw) as YedeklemeLogKaydi[]) : [];
    } catch {
      return [];
    }
  })();
  const id = list.length > 0 ? Math.max(...list.map((l) => l.id)) + 1 : 1;
  // Log çok büyümesin diye son 50 kayıt tutulur.
  const next = [...list, { id, ...entry }].slice(-50);
  window.localStorage.setItem(LOG_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(YEDEKLEME_EVENT));
}

export function getSonYedekSnapshot(): YedekSnapshot | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as YedekSnapshot) : null;
  } catch {
    return null;
  }
}

// Tüm dershane-* verisinin anlık görüntüsünü alır (yedekleme/log
// anahtarlarının kendisi hariç) ve bir log kaydı düşer.
export function yedekAl(): YedeklemeLogKaydi {
  try {
    const veri: Record<string, string> = {};
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith("dershane-")) continue;
      if (key === SNAPSHOT_KEY || key === LOG_KEY || key === SON_YEDEK_TARIHI_KEY) continue;
      veri[key] = window.localStorage.getItem(key) ?? "";
    }
    const snapshot: YedekSnapshot = { alinmaTarihi: new Date().toISOString(), veri };
    window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
    window.localStorage.setItem(SON_YEDEK_TARIHI_KEY, bugunISO());
    const entry: Omit<YedeklemeLogKaydi, "id"> = { tarih: snapshot.alinmaTarihi, durum: "basarili" };
    logEkle(entry);
    return { id: 0, ...entry };
  } catch (err) {
    const entry: Omit<YedeklemeLogKaydi, "id"> = {
      tarih: new Date().toISOString(),
      durum: "basarisiz",
      hata: err instanceof Error ? err.message : "Bilinmeyen hata",
    };
    logEkle(entry);
    return { id: 0, ...entry };
  }
}

// Bugün için henüz yedek alınmadıysa alır. Panel açılışında bir kez çağrılır.
export function gunlukYedegiKontrolEt() {
  if (typeof window === "undefined") return;
  const sonTarih = window.localStorage.getItem(SON_YEDEK_TARIHI_KEY);
  if (sonTarih === bugunISO()) return;
  yedekAl();
}

// Son alınan yedeği kullanıcının cihazına gerçek bir JSON dosyası olarak
// indirir — localStorage'ın dışına çıkan tek gerçek "ayrı depolama" burasıdır.
export function yedegiIndir() {
  const snapshot = getSonYedekSnapshot();
  if (!snapshot) return false;
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `dershane-yedek-${snapshot.alinmaTarihi.split("T")[0]}.json`;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}
