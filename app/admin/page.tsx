"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Crown,
  Download,
  Edit,
  Info,
  LogOut,
  Mail,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import { getSession, initSupabaseSession, logout, type Session } from "@/lib/session";
import { getPlans, savePlans, type Plan } from "@/lib/plans";
import { getSubscribers, saveSubscribers, type SubStatus, type Subscriber } from "@/lib/subscribers";
import { getStudents } from "@/lib/data";
import { downloadPdfReport } from "@/lib/pdf-report";
import {
  CONTACT_MESSAGES_EVENT,
  deleteContactMessage,
  getContactMessages,
  type ContactMessage,
} from "@/lib/contact-messages";

const statusMap: Record<SubStatus, { text: string; cls: string }> = {
  active: { text: "Aktif", cls: "bg-green-50 text-green-600 border-green-200" },
  pending: { text: "Yenileme Bekliyor", cls: "bg-amber-50 text-amber-600 border-amber-200" },
  expired: { text: "Süresi Doldu", cls: "bg-red-50 text-red-600 border-red-200" },
};

const emptySubForm = { name: "", email: "", password: "", plan: "", start: "", end: "", status: "active" as SubStatus };
const emptyPlanForm = { name: "", price: "", desc: "", recommended: false, studentLimit: "", unlimited: false };

function toDateInput(ddmmyyyy: string): string {
  const [d, m, y] = ddmmyyyy.split(".");
  return d && m && y ? `${y}-${m}-${d}` : "";
}

function fromDateInput(yyyymmdd: string): string {
  const [y, m, d] = yyyymmdd.split("-");
  return y && m && d ? `${d}.${m}.${y}` : "";
}

export default function AdminPage() {
  const router = useRouter();
  const [session, setSessionState] = useState<Session | null>(null);
  const [toast, setToast] = useState("");

  const [totalStudents, setTotalStudents] = useState(0);
  const [subscribers, setSubscribersState] = useState<Subscriber[]>(getSubscribers());
  const [plans, setPlansState] = useState<Plan[]>(getPlans());
  const [messages, setMessages] = useState<ContactMessage[]>(getContactMessages());
  const [page, setPage] = useState(1);
  const perPage = 5;

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [subForm, setSubForm] = useState(emptySubForm);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null);
  const [planForm, setPlanForm] = useState(emptyPlanForm);

  useEffect(() => {
    initSupabaseSession().then(() => setSessionState(getSession()));
    getStudents().then((s) => setTotalStudents(s.length));
    setSubscribersState(getSubscribers());
    setPlansState(getPlans());
    setMessages(getContactMessages());
    const onMessagesUpdate = () => setMessages(getContactMessages());
    window.addEventListener(CONTACT_MESSAGES_EVENT, onMessagesUpdate);
    return () => window.removeEventListener(CONTACT_MESSAGES_EVENT, onMessagesUpdate);
  }, []);

  function removeMessage(msg: ContactMessage) {
    if (!confirm(`${msg.name} adlı kişinin mesajını silmek istediğinize emin misiniz?`)) return;
    deleteContactMessage(msg.id);
    setMessages(getContactMessages());
    showToast("Mesaj silindi.");
  }

  function updateSubscribers(next: Subscriber[]) {
    setSubscribersState(next);
    saveSubscribers(next);
  }

  function updatePlans(next: Plan[]) {
    setPlansState(next);
    savePlans(next);
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  // ===== İSTATİSTİKLER (abone listesinden hesaplanır) =====
  const totalSubs = subscribers.length;
  const activeSubs = subscribers.filter((s) => s.status === "active").length;
  const expiredSubs = subscribers.filter((s) => s.status === "expired").length;
  const monthlyRevenue = subscribers.reduce((sum, s) => {
    const plan = plans.find((p) => p.name === s.plan);
    return sum + (plan?.price ?? 0);
  }, 0);

  // ===== SAYFALAMA =====
  const totalPages = Math.max(Math.ceil(subscribers.length / perPage), 1);
  const safePage = Math.min(page, totalPages);
  const pageData = useMemo(
    () => subscribers.slice((safePage - 1) * perPage, safePage * perPage),
    [subscribers, safePage]
  );

  // ===== ABONE CRUD =====
  function openCreateSub() {
    setEditingSubId(null);
    setSubForm({ ...emptySubForm, plan: plans[0]?.name ?? "" });
    setSubModalOpen(true);
  }

  function openEditSub(sub: Subscriber) {
    setEditingSubId(sub.id);
    setSubForm({
      name: sub.name,
      email: sub.email,
      password: sub.password,
      plan: sub.plan,
      start: toDateInput(sub.start),
      end: toDateInput(sub.end),
      status: sub.status,
    });
    setSubModalOpen(true);
  }

  function handleSubSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!subForm.name.trim() || !subForm.email.trim() || !subForm.password.trim() || !subForm.plan || !subForm.start || !subForm.end) return;

    const payload = {
      name: subForm.name.trim(),
      email: subForm.email.trim(),
      password: subForm.password.trim(),
      plan: subForm.plan,
      start: fromDateInput(subForm.start),
      end: fromDateInput(subForm.end),
      status: subForm.status,
    };

    if (editingSubId !== null) {
      updateSubscribers(subscribers.map((s) => (s.id === editingSubId ? { ...s, ...payload } : s)));
      showToast(`${payload.name} güncellendi ✓`);
    } else {
      const newId = subscribers.length > 0 ? Math.max(...subscribers.map((s) => s.id)) + 1 : 1;
      updateSubscribers([...subscribers, { id: newId, ...payload }]);
      showToast(`${payload.name} abone olarak eklendi ✓ — artık bu bilgilerle öğretmen paneline giriş yapabilir.`);
    }
    setSubModalOpen(false);
  }

  function deleteSub(sub: Subscriber) {
    if (!confirm(`${sub.name} adlı aboneyi silmek istediğinize emin misiniz? Silindiğinde bu hesapla giriş yapılamaz.`)) return;
    updateSubscribers(subscribers.filter((s) => s.id !== sub.id));
    showToast(`${sub.name} silindi.`);
  }

  // ===== PLAN CRUD =====
  function openCreatePlan() {
    setEditingPlanId(null);
    setPlanForm(emptyPlanForm);
    setPlanModalOpen(true);
  }

  function openEditPlan(plan: Plan) {
    setEditingPlanId(plan.id);
    setPlanForm({
      name: plan.name,
      price: String(plan.price),
      desc: plan.desc,
      recommended: plan.recommended,
      studentLimit: plan.studentLimit !== null ? String(plan.studentLimit) : "",
      unlimited: plan.studentLimit === null,
    });
    setPlanModalOpen(true);
  }

  function handlePlanSubmit(e: React.FormEvent) {
    e.preventDefault();
    const price = parseFloat(planForm.price.replace(",", "."));
    if (!planForm.name.trim() || Number.isNaN(price)) return;
    const studentLimit = planForm.unlimited ? null : parseInt(planForm.studentLimit, 10);
    if (!planForm.unlimited && (Number.isNaN(studentLimit) || studentLimit === null || studentLimit <= 0)) return;

    const payload = {
      name: planForm.name.trim(),
      price,
      desc: planForm.desc.trim(),
      recommended: planForm.recommended,
      studentLimit,
    };

    if (editingPlanId !== null) {
      const oldPlan = plans.find((p) => p.id === editingPlanId);
      let nextPlans = plans.map((p) => ({
        ...p,
        ...(p.id === editingPlanId ? payload : {}),
        recommended: p.id === editingPlanId ? payload.recommended : payload.recommended ? false : p.recommended,
      }));
      updatePlans(nextPlans);
      if (oldPlan && oldPlan.name !== payload.name) {
        updateSubscribers(subscribers.map((s) => (s.plan === oldPlan.name ? { ...s, plan: payload.name } : s)));
      }
      showToast(`${payload.name} planı güncellendi ✓`);
    } else {
      const newId = plans.length > 0 ? Math.max(...plans.map((p) => p.id)) + 1 : 1;
      const nextPlans = [
        ...(payload.recommended ? plans.map((p) => ({ ...p, recommended: false })) : plans),
        { id: newId, ...payload },
      ];
      updatePlans(nextPlans);
      showToast(`${payload.name} planı eklendi ✓`);
    }
    setPlanModalOpen(false);
  }

  function deletePlan(plan: Plan) {
    const inUse = subscribers.filter((s) => s.plan === plan.name).length;
    if (inUse > 0) {
      alert(`Bu planı kullanan ${inUse} abone var. Silmeden önce bu aboneleri başka bir plana taşıyın.`);
      return;
    }
    if (!confirm(`"${plan.name}" planını silmek istediğinize emin misiniz?`)) return;
    updatePlans(plans.filter((p) => p.id !== plan.id));
    showToast(`${plan.name} planı silindi.`);
  }

  // ===== RAPOR İNDİR (PDF) =====
  function downloadReport() {
    downloadPdfReport({
      title: "Abone Raporu",
      subtitle: "Dershane Admin Paneli — Tüm aboneler ve abonelik durumları",
      meta: [
        { label: "Toplam Abone", value: String(totalSubs) },
        { label: "Aktif Abone", value: String(activeSubs) },
        { label: "Süresi Dolan", value: String(expiredSubs) },
        { label: "Aylık Gelir", value: `₺ ${monthlyRevenue.toLocaleString("tr-TR")}` },
      ],
      sections: [
        {
          columns: ["Ad Soyad", "E-posta", "Plan", "Başlangıç", "Bitiş", "Durum"],
          rows: subscribers.map((s) => [s.name, s.email, s.plan, s.start, s.end, statusMap[s.status].text]),
        },
      ],
      filename: "abone-raporu.pdf",
    });
  }

  const inputCls = "w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900";
  const labelCls = "block text-slate-700 font-medium mb-1";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Admin Paneli</h1>
            <p className="text-xs text-slate-500 mt-0.5">Sistem genel istatistikler, aboneler ve plan yönetimi.</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {session && (
              <span className="text-slate-500 mr-1">
                <span className="font-medium text-slate-700">{session.name}</span> olarak giriş yapıldı
              </span>
            )}
            <button
              onClick={openCreateSub}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white font-medium hover:bg-slate-800"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Abone Ekle</span>
            </button>
            <button
              onClick={downloadReport}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Rapor İndir</span>
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 font-medium text-slate-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Çıkış Yap</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4 text-xs">
          <div className="border-l-4 border-l-slate-900 bg-white border border-slate-200 p-4 space-y-1">
            <span className="text-slate-500 font-medium block">Toplam Abone</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900">{totalSubs}</span>
            </div>
          </div>
          <div className="border-l-4 border-l-slate-900 bg-white border border-slate-200 p-4 space-y-1">
            <span className="text-slate-500 font-medium block">Aktif Abone</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900">{activeSubs}</span>
              <span className="text-slate-500 font-mono text-[11px]">
                {totalSubs > 0 ? `%${Math.round((activeSubs / totalSubs) * 100)} aktif` : "-"}
              </span>
            </div>
          </div>
          <div className="border-l-4 border-l-slate-900 bg-white border border-slate-200 p-4 space-y-1">
            <span className="text-slate-500 font-medium block">Aylık Gelir</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900">
                ₺ {monthlyRevenue.toLocaleString("tr-TR")}
              </span>
            </div>
          </div>
          <div className="border-l-4 border-l-slate-900 bg-white border border-slate-200 p-4 space-y-1">
            <span className="text-slate-500 font-medium block">Toplam Öğrenci</span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold font-mono text-slate-900">{totalStudents}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-8 bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Aboneler</h2>
              </div>
              <span className="text-[10px] font-mono text-slate-500">{subscribers.length} abone</span>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 font-mono text-slate-500 uppercase">
                  <th className="p-2">KULLANICI</th>
                  <th className="p-2">PLAN</th>
                  <th className="p-2">BAŞLANGIÇ</th>
                  <th className="p-2">BİTİŞ</th>
                  <th className="p-2">DURUM</th>
                  <th className="p-2 text-right">İŞLEM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageData.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-slate-500">Hiç abone bulunamadı.</td>
                  </tr>
                )}
                {pageData.map((sub) => {
                  const status = statusMap[sub.status];
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50">
                      <td className="p-2">
                        <div className="font-medium text-slate-900">{sub.name}</div>
                        <div className="text-[10px] text-slate-500">{sub.email}</div>
                        <div className="text-[10px] text-slate-400 font-mono">Şifre: {sub.password}</div>
                      </td>
                      <td className="p-2">
                        <span
                          className={`text-[10px] px-1.5 py-0.5 border font-mono ${
                            sub.plan === "Temel"
                              ? "bg-slate-200 text-slate-700 border-slate-300"
                              : "bg-slate-900 text-white border-slate-900"
                          }`}
                        >
                          {sub.plan}
                        </span>
                      </td>
                      <td className="p-2 font-mono text-slate-600">{sub.start}</td>
                      <td className="p-2 font-mono text-slate-600">{sub.end}</td>
                      <td className="p-2">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 border uppercase ${status.cls}`}>{status.text}</span>
                      </td>
                      <td className="p-2 text-right whitespace-nowrap">
                        <button onClick={() => openEditSub(sub)} className="text-slate-600 hover:text-slate-900 mr-2">
                          Düzenle
                        </button>
                        <button onClick={() => deleteSub(sub)} className="text-red-600 hover:text-red-800">
                          Sil
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-200 pt-2">
              <div>
                Toplam <strong className="text-slate-900">{subscribers.length}</strong> abone
              </div>
              <div className="flex items-center gap-1 font-mono">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={safePage <= 1}
                  className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  «
                </button>
                <span className="px-2 py-1 bg-slate-900 text-white font-bold">{safePage}</span>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={safePage >= totalPages}
                  className="px-2 py-1 border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  »
                </button>
              </div>
            </div>
          </div>

          <div className="col-span-4 space-y-4">
            <div className="bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <Crown className="w-4 h-4 text-slate-700" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Planlar</h2>
                </div>
                <button onClick={openCreatePlan} className="text-[10px] text-slate-600 hover:text-slate-900 flex items-center gap-1">
                  <Plus className="w-3 h-3" />
                  <span>Ekle</span>
                </button>
              </div>

              <div className="space-y-2">
                {plans.map((plan) => {
                  const count = subscribers.filter((s) => s.plan === plan.name).length;
                  return (
                    <div
                      key={plan.id}
                      className={`p-3 space-y-1 border transition-colors hover:border-slate-900 ${
                        plan.recommended ? "border-slate-900 bg-slate-50" : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                          {plan.name}
                          {plan.recommended && (
                            <span className="bg-slate-900 text-white text-[9px] px-1.5 py-0.5 font-mono">Önerilen</span>
                          )}
                        </span>
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEditPlan(plan)} className="text-slate-400 hover:text-slate-900">
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => deletePlan(plan)} className="text-red-400 hover:text-red-700">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="text-sm font-mono font-bold text-slate-900">₺ {plan.price.toLocaleString("tr-TR")}</div>
                      <div className="text-[10px] text-slate-500">
                        / ay · {plan.studentLimit !== null ? `${plan.studentLimit} öğrenci` : "Sınırsız öğrenci"} · {plan.desc}
                      </div>
                      <div className="text-[10px] text-slate-400">{count} abone</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <Info className="w-4 h-4 text-slate-700" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Sistem Bilgisi</h2>
              </div>
              <div className="space-y-1 text-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500">Toplam Kullanıcı</span>
                  <span className="font-mono font-bold">{totalSubs}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Aktif Abone</span>
                  <span className="font-mono font-bold text-emerald-600">{activeSubs}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Süresi Dolan</span>
                  <span className="font-mono font-bold text-red-600">{expiredSubs}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Aylık Gelir</span>
                  <span className="font-mono font-bold">₺ {monthlyRevenue.toLocaleString("tr-TR")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Toplam Öğrenci</span>
                  <span className="font-mono font-bold">{totalStudents}</span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1 mt-1">
                  <span className="text-slate-500">Sürüm</span>
                  <span className="font-mono">v1.0.0</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-slate-700" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Hızlı İletişim Mesajları</h2>
            </div>
            <span className="text-[10px] font-mono text-slate-500">{messages.length} mesaj</span>
          </div>

          {messages.length === 0 ? (
            <p className="text-xs text-slate-500 p-4 text-center">Sitedeki hızlı iletişim formundan henüz mesaj gelmedi.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {messages.map((msg) => (
                <div key={msg.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">{msg.name}</span>
                      <span className="text-slate-400 font-mono text-[10px]">{msg.email}</span>
                    </div>
                    <p className="text-slate-600">{msg.message}</p>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {new Date(msg.createdAt).toLocaleString("tr-TR")}
                    </span>
                  </div>
                  <button
                    onClick={() => removeMessage(msg)}
                    className="text-red-600 hover:text-red-800 shrink-0"
                  >
                    Sil
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Abone Ekle/Düzenle Modal */}
      <Modal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        title={editingSubId !== null ? "Aboneyi Düzenle" : "Abone Ekle"}
        icon={UserPlus}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubSubmit} className="space-y-3 text-xs">
          <div>
            <label className={labelCls}>Ad Soyad *</label>
            <input
              type="text"
              value={subForm.name}
              onChange={(e) => setSubForm((prev) => ({ ...prev, name: e.target.value }))}
              required
              placeholder="Örn: Öğr. Ahmet"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>E-posta *</label>
            <input
              type="email"
              value={subForm.email}
              onChange={(e) => setSubForm((prev) => ({ ...prev, email: e.target.value }))}
              required
              placeholder="ornek@dershane.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Şifre * <span className="text-slate-400 font-normal">(bu bilgiyle öğretmen paneline giriş yapar)</span></label>
            <input
              type="text"
              value={subForm.password}
              onChange={(e) => setSubForm((prev) => ({ ...prev, password: e.target.value }))}
              required
              placeholder="Örn: dershane2026"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className={labelCls}>Plan *</label>
            <select
              value={subForm.plan}
              onChange={(e) => setSubForm((prev) => ({ ...prev, plan: e.target.value }))}
              required
              className={inputCls}
            >
              <option value="">Plan Seçiniz...</option>
              {plans.map((p) => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Başlangıç *</label>
              <input
                type="date"
                value={subForm.start}
                onChange={(e) => setSubForm((prev) => ({ ...prev, start: e.target.value }))}
                required
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Bitiş *</label>
              <input
                type="date"
                value={subForm.end}
                onChange={(e) => setSubForm((prev) => ({ ...prev, end: e.target.value }))}
                required
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Durum *</label>
            <select
              value={subForm.status}
              onChange={(e) => setSubForm((prev) => ({ ...prev, status: e.target.value as SubStatus }))}
              className={inputCls}
            >
              <option value="active">Aktif</option>
              <option value="pending">Yenileme Bekliyor</option>
              <option value="expired">Süresi Doldu</option>
            </select>
            <p className="text-[10px] text-slate-400 mt-1">
              &quot;Yenileme Bekliyor&quot; veya &quot;Süresi Doldu&quot; durumundaki hesaplar giriş ekranında engellenir. Bitiş tarihi geçtiğinde durum otomatik olarak &quot;Süresi Doldu&quot;ya döner.
            </p>
          </div>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setSubModalOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">
              İptal
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">
              {editingSubId !== null ? "Kaydet" : "Abone Ekle"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Plan Ekle/Düzenle Modal */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editingPlanId !== null ? "Planı Düzenle" : "Yeni Plan Ekle"}
        icon={Crown}
        maxWidth="max-w-md"
      >
        <form onSubmit={handlePlanSubmit} className="space-y-3 text-xs">
          <div>
            <label className={labelCls}>Plan Adı *</label>
            <input
              type="text"
              value={planForm.name}
              onChange={(e) => setPlanForm((prev) => ({ ...prev, name: e.target.value }))}
              required
              placeholder="Örn: Temel"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Aylık Fiyat (₺) *</label>
            <input
              type="text"
              inputMode="decimal"
              value={planForm.price}
              onChange={(e) => setPlanForm((prev) => ({ ...prev, price: e.target.value }))}
              required
              placeholder="Örn: 299"
              className={inputCls}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-slate-700 font-medium">Öğrenci Sınırı *</label>
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-600">
                <input
                  type="checkbox"
                  checked={planForm.unlimited}
                  onChange={(e) => setPlanForm((prev) => ({ ...prev, unlimited: e.target.checked }))}
                />
                Sınırsız
              </label>
            </div>
            <input
              type="number"
              min={1}
              value={planForm.studentLimit}
              onChange={(e) => setPlanForm((prev) => ({ ...prev, studentLimit: e.target.value }))}
              disabled={planForm.unlimited}
              required={!planForm.unlimited}
              placeholder="Örn: 30"
              className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-400`}
            />
          </div>
          <div>
            <label className={labelCls}>Açıklama</label>
            <input
              type="text"
              value={planForm.desc}
              onChange={(e) => setPlanForm((prev) => ({ ...prev, desc: e.target.value }))}
              placeholder="Örn: Temel modüller"
              className={inputCls}
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={planForm.recommended}
              onChange={(e) => setPlanForm((prev) => ({ ...prev, recommended: e.target.checked }))}
            />
            <span className="text-slate-700">Önerilen plan olarak işaretle</span>
          </label>
          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button type="button" onClick={() => setPlanModalOpen(false)} className="px-3 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium">
              İptal
            </button>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium">
              {editingPlanId !== null ? "Kaydet" : "Planı Ekle"}
            </button>
          </div>
        </form>
      </Modal>

      {toast && (
        <div className="fixed bottom-4 right-4 bg-slate-900 text-white text-xs px-4 py-2 border border-slate-700 z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
