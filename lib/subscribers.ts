export type SubStatus = "active" | "pending" | "expired";

export interface Subscriber {
  id: number;
  name: string;
  email: string;
  password: string;
  plan: string;
  start: string; // dd.mm.yyyy
  end: string; // dd.mm.yyyy
  status: SubStatus;
}

const STORAGE_KEY = "dershane-subscribers";
export const SUBSCRIBERS_EVENT = "dershane-subscribers-updated";

const defaultSubscribers: Subscriber[] = [
  { id: 1, name: "Öğr. Ahmet", email: "ogretmen@dershane.com", password: "ogretmen123", plan: "Pro", start: "01.06.2026", end: "01.09.2027", status: "active" },
];

function parseDMY(ddmmyyyy: string): Date {
  const [d, m, y] = ddmmyyyy.split(".").map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

// Bitiş tarihi geçmiş ama hâlâ "active"/"pending" görünen aboneleri otomatik
// olarak "expired" işaretler.
function autoExpire(list: Subscriber[]): { list: Subscriber[]; changed: boolean } {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let changed = false;
  const next = list.map((s) => {
    if (s.status !== "expired" && parseDMY(s.end) < today) {
      changed = true;
      return { ...s, status: "expired" as SubStatus };
    }
    return s;
  });
  return { list: next, changed };
}

export function getSubscribers(): Subscriber[] {
  if (typeof window === "undefined") return defaultSubscribers;
  let list: Subscriber[];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    list = raw ? (JSON.parse(raw) as Subscriber[]) : defaultSubscribers;
  } catch {
    list = defaultSubscribers;
  }
  const { list: corrected, changed } = autoExpire(list);
  if (changed) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(corrected));
  }
  return corrected;
}

export function saveSubscribers(list: Subscriber[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(SUBSCRIBERS_EVENT));
}

export function findSubscriberAccount(email: string, password: string): Subscriber | undefined {
  const normalized = email.trim().toLocaleLowerCase("tr");
  return getSubscribers().find((s) => s.email.toLocaleLowerCase("tr") === normalized && s.password === password);
}
