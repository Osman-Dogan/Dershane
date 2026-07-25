export interface Plan {
  id: number;
  name: string;
  price: number;
  desc: string;
  recommended: boolean;
  studentLimit: number | null; // null = sınırsız
}

const STORAGE_KEY = "dershane-plans";
export const PLANS_EVENT = "dershane-plans-updated";

const defaultPlans: Plan[] = [
  { id: 1, name: "Temel", price: 299, desc: "Temel modüller", recommended: false, studentLimit: 30 },
  { id: 2, name: "Pro", price: 699, desc: "Tüm modüller", recommended: true, studentLimit: 100 },
  { id: 3, name: "Kurumsal", price: 1299, desc: "Tüm modüller + API", recommended: false, studentLimit: null },
];

export function getPlans(): Plan[] {
  if (typeof window === "undefined") return defaultPlans;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Plan[]) : defaultPlans;
  } catch {
    return defaultPlans;
  }
}

export function savePlans(plans: Plan[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
  window.dispatchEvent(new Event(PLANS_EVENT));
}
