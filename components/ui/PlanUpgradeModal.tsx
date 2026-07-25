"use client";

import { useState } from "react";
import { Banknote, Check, CheckCircle2, Crown, CreditCard, Lock, X } from "lucide-react";

interface PlanUpgradeModalProps {
  open: boolean;
  onClose: () => void;
  onComplete: (planId: string) => void;
}

type Period = "monthly" | "yearly";

const plans = [
  {
    id: "temel",
    name: "Temel",
    tagline: "Başlangıç seviyesi",
    priceMonthly: 299,
    priceYearly: 239,
    features: ["30 öğrenci kontenjanı", "Temel modüller", "E-posta desteği"],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "En popüler",
    priceMonthly: 699,
    priceYearly: 559,
    recommended: true,
    features: ["100 öğrenci kontenjanı", "Tüm modüller", "Rehberlik raporları", "7/24 öncelikli destek"],
  },
  {
    id: "kurumsal",
    name: "Kurumsal",
    tagline: "Tam yetkili",
    priceMonthly: 1299,
    priceYearly: 1039,
    features: ["Sınırsız öğrenci", "Tüm modüller + API", "Özel raporlama", "Hesap yöneticisi", "Özel entegrasyon"],
  },
];

export default function PlanUpgradeModal({ open, onClose, onComplete }: PlanUpgradeModalProps) {
  const [period, setPeriod] = useState<Period>("monthly");
  const [selectedPlan, setSelectedPlan] = useState("pro");
  const [payment, setPayment] = useState<"card" | "transfer">("card");
  const [billing, setBilling] = useState({
    name: "Özel Dershane Anadolu Lisesi",
    taxNo: "1234567890",
    address: "Çankaya / Ankara, Türkiye",
  });
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const current = plans.find((p) => p.id === selectedPlan)!;
  const price = period === "monthly" ? current.priceMonthly : current.priceYearly;

  function complete() {
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      onComplete(selectedPlan);
    }, 600);
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50 p-4"
      style={{ background: "rgba(15, 23, 42, 0.5)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border-2 border-slate-900 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 p-4">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-slate-900" />
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Plan Yükselt</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-900 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-slate-50 border border-slate-200 p-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500 font-medium">Mevcut Plan</span>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">Pro</span>
                <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[10px] px-1.5 py-0.5 font-mono font-bold">Aylık</span>
              </div>
              <p className="text-xs text-slate-500">₺ 699 / ay</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500">Kalan kontenjan</span>
              <p className="text-sm font-mono font-bold text-slate-900">58 / 100</p>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2 mb-3">Yeni Plan Seç</h3>

            <div className="flex items-center gap-4 mb-4">
              <span className="text-xs text-slate-500 font-medium">Ödeme periyodu:</span>
              <div className="flex">
                <button
                  onClick={() => setPeriod("monthly")}
                  className={`border py-1.5 px-5 text-[11px] font-semibold border-r-0 ${
                    period === "monthly" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  Aylık
                </button>
                <button
                  onClick={() => setPeriod("yearly")}
                  className={`border py-1.5 px-5 text-[11px] font-semibold ${
                    period === "yearly" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
                  }`}
                >
                  Yıllık <span className={period === "yearly" ? "text-emerald-300 font-bold" : "text-emerald-600 font-bold"}>(%20 indirim)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 text-xs">
              {plans.map((plan) => {
                const selected = selectedPlan === plan.id;
                const planPrice = period === "monthly" ? plan.priceMonthly : plan.priceYearly;
                return (
                  <div
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan.id)}
                    className={`p-4 space-y-2 relative cursor-pointer border transition-colors ${
                      selected ? "border-slate-900 bg-slate-50" : "border-slate-200 hover:border-slate-900"
                    }`}
                  >
                    {plan.recommended && (
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[9px] px-2 py-0.5 font-mono font-bold uppercase tracking-wider">
                        Önerilen
                      </span>
                    )}
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-slate-900">{plan.name}</div>
                        <div className="text-[10px] text-slate-500">{plan.tagline}</div>
                      </div>
                      {selected && <CheckCircle2 className="w-5 h-5 text-slate-900 shrink-0" />}
                    </div>
                    <div>
                      <span className="text-xl font-bold font-mono text-slate-900">₺ {planPrice.toLocaleString("tr-TR")}</span>
                      <span className="text-[10px] text-slate-500"> / ay</span>
                    </div>
                    <ul className="space-y-0.5">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-2 text-slate-600 py-0.5">
                          <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      onClick={() => setSelectedPlan(plan.id)}
                      className={`w-full py-1.5 font-medium text-xs ${
                        selected ? "bg-slate-900 text-white hover:bg-slate-800" : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {selected ? "Seçili" : "Seç"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2 mb-3">Ödeme Yöntemi</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label
                className={`border p-3 flex items-center gap-2 cursor-pointer ${payment === "card" ? "border-slate-900" : "border-slate-200 hover:border-slate-900"}`}
              >
                <input type="radio" name="payment" checked={payment === "card"} onChange={() => setPayment("card")} className="w-4 h-4" />
                <CreditCard className="w-4 h-4 text-slate-600" />
                <span className="text-slate-700">Kredi / Banka Kartı</span>
              </label>
              <label
                className={`border p-3 flex items-center gap-2 cursor-pointer ${payment === "transfer" ? "border-slate-900" : "border-slate-200 hover:border-slate-900"}`}
              >
                <input type="radio" name="payment" checked={payment === "transfer"} onChange={() => setPayment("transfer")} className="w-4 h-4" />
                <Banknote className="w-4 h-4 text-slate-600" />
                <span className="text-slate-700">Havale / EFT</span>
              </label>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2 mb-3">Fatura Bilgileri</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 font-medium mb-0.5">Fatura Adı</label>
                <input
                  type="text"
                  value={billing.name}
                  onChange={(e) => setBilling((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-0.5">Vergi No / TC</label>
                <input
                  type="text"
                  value={billing.taxNo}
                  onChange={(e) => setBilling((prev) => ({ ...prev, taxNo: e.target.value }))}
                  className="w-full border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-slate-600 font-medium mb-0.5">Adres</label>
                <input
                  type="text"
                  value={billing.address}
                  onChange={(e) => setBilling((prev) => ({ ...prev, address: e.target.value }))}
                  className="w-full border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500">Toplam</span>
              <div>
                <span className="text-lg font-bold font-mono text-slate-900">₺ {price.toLocaleString("tr-TR")}</span>
                <span className="text-xs text-slate-500"> / ay</span>
                <span className="ml-3 text-[10px] text-emerald-600 font-semibold">KDV dahil</span>
              </div>
              <p className="text-[10px] text-slate-400">Yıllık seçerseniz %20 indirim kazanırsınız.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={onClose} className="px-4 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium text-xs">
                İptal
              </button>
              <button
                onClick={complete}
                disabled={submitting}
                className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium text-xs flex items-center gap-1.5 disabled:opacity-50"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{submitting ? "İşleniyor..." : "Yükseltmeyi Tamamla"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
