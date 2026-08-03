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
import Toast from "@/components/ui/Toast";
import { useConfirm } from "@/lib/use-confirm";
import { getSession, initSupabaseSession, logout, type Session } from "@/lib/session";
import {
  addPlan,
  deletePlan as deletePlanAdmin,
  getPlansAdmin,
  PLANS_ADMIN_EVENT,
  updatePlan,
  type Plan,
} from "@/lib/plans-admin";
import {
  createSchoolSubscriber,
  disableSchoolSubscriber,
  getSchoolSubscribers,
  SCHOOLS_ADMIN_EVENT,
  updateSchoolSubscriber,
  type SchoolAccountType,
  type SchoolSubscriber,
  type SubStatus,
} from "@/lib/schools-admin";
import { getStudents } from "@/lib/data";
import {
  deleteContactMessageAdmin,
  getContactMessagesAdmin,
  type ContactMessage,
} from "@/lib/contact-messages-admin";

const statusMap: Record<SubStatus, { text: string; cls: string }> = {
  active: { text: "Aktif", cls: "bg-green-50 text-green-600 border-green-200" },
  pending: { text: "Yenileme Bekliyor", cls: "bg-amber-50 text-amber-600 border-amber-200" },
  expired: { text: "Süresi Doldu", cls: "bg-red-50 text-red-600 border-red-200" },
};

const emptySubForm = {
  schoolName: "",
  ownerName: "",
  ownerEmail: "",
  ownerPassword: "",
  planId: "",
  start: "",
  end: "",
  status: "active" as SubStatus,
  accountType: "dershane" as SchoolAccountType,
};
const ACCOUNT_TYPE_LABEL: Record<SchoolAccountType, string> = {
  dershane: "Dershane",
  bireysel_kocluk: "Bireysel Koçluk",
};
const emptyPlanForm = { name: "", price: "", desc: "", recommended: false, studentLimit: "", unlimited: false };

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${d}.${m}.${y}` : iso;
}

export default function AdminPage() {
  const router = useRouter();
  const { confirm, ConfirmDialog } = useConfirm();
  const [session, setSessionState] = useState<Session | null>(null);
  const [toast, setToast] = useState("");
  const [loading, setLoading] = useState(true);

  const [totalStudents, setTotalStudents] = useState(0);
  const [subscribers, setSubscribersState] = useState<SchoolSubscriber[]>([]);
  const [plans, setPlansState] = useState<Plan[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [page, setPage] = useState(1);
  const perPage = 5;

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subForm, setSubForm] = useState(emptySubForm);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState(emptyPlanForm);

  async function reloadSubscribers() {
    setSubscribersState(await getSchoolSubscribers());
  }

  async function reloadPlans() {
    setPlansState(await getPlansAdmin());
  }

  async function reloadMessages() {
    setMessages(await getContactMessagesAdmin());
  }

  useEffect(() => {
    initSupabaseSession().then(() => setSessionState(getSession()));
    getStudents().then((s) => setTotalStudents(s.length)); // TODO: yalnızca mevcut okulun öğrencilerini sayar (RLS kapsamlı) — okullar arası gerçek toplam değil.

    Promise.all([getSchoolSubscribers(), getPlansAdmin(), getContactMessagesAdmin()]).then(
      ([subs, pls, msgs]) => {
        setSubscribersState(subs);
        setPlansState(pls);
        setMessages(msgs);
        setLoading(false);
      }
    );

    const onSchoolsUpdate = () => reloadSubscribers();
    const onPlansUpdate = () => {
      reloadPlans();
      reloadSubscribers();
    };
    window.addEventListener(SCHOOLS_ADMIN_EVENT, onSchoolsUpdate);
    window.addEventListener(PLANS_ADMIN_EVENT, onPlansUpdate);
    return () => {
      window.removeEventListener(SCHOOLS_ADMIN_EVENT, onSchoolsUpdate);
      window.removeEventListener(PLANS_ADMIN_EVENT, onPlansUpdate);
    };
  }, []);

  async function removeMessage(msg: ContactMessage) {
    if (!(await confirm(`${msg.name} adlı kişinin mesajını silmek istediğinize emin misiniz?`))) return;
    try {
      await deleteContactMessageAdmin(msg.id);
      await reloadMessages();
      showToast("Mesaj silindi.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Mesaj silinemedi.");
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  async function handleLogout() {
    await logout();
    // router.push yerine tam sayfa yönlendirme: client-side navigasyon,
    // lib/*.ts'teki modül-seviyesi TTL önbellekleri (getClasses/getStudents/
    // getAccess vb.) ve middleware'in roleCache'ini temizlemiyordu — kullanıcı
    // çıkış yaptıktan sonra panelde kalıyor gibi görünüyordu, F5 atınca
    // düzeliyordu çünkü sayfa yenilenince bu önbellekler sıfırlanıyordu.
    window.location.href = "/login";
  }

  // ===== İSTATİSTİKLER (abone listesinden hesaplanır) =====
  const totalSubs = subscribers.length;
  const activeSubs = subscribers.filter((s) => s.status === "active").length;
  const expiredSubs = subscribers.filter((s) => s.status === "expired").length;
  const monthlyRevenue = subscribers.reduce((sum, s) => {
    const plan = plans.find((p) => p.id === s.planId);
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
    setSubForm({ ...emptySubForm, planId: plans[0]?.id ?? "" });
    setSubModalOpen(true);
  }

  function openEditSub(sub: SchoolSubscriber) {
    setEditingSubId(sub.id);
    setSubForm({
      schoolName: sub.name,
      ownerName: sub.ownerName ?? "",
      ownerEmail: sub.ownerEmail ?? "",
      ownerPassword: "",
      planId: sub.planId ?? "",
      start: sub.subStart ?? "",
      end: sub.subEnd ?? "",
      status: sub.status,
      accountType: sub.accountType,
    });
    setSubModalOpen(true);
  }

  async function handleSubSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!subForm.ownerName.trim() || !subForm.ownerEmail.trim() || !subForm.planId || !subForm.start || !subForm.end) return;
    if (editingSubId === null && (!subForm.schoolName.trim() || !subForm.ownerPassword.trim())) return;

    try {
      if (editingSubId !== null) {
        await updateSchoolSubscriber(editingSubId, {
          planId: subForm.planId,
          subStart: subForm.start,
          subEnd: subForm.end,
          status: subForm.status,
          accountType: subForm.accountType,
          ownerName: subForm.ownerName.trim(),
          ownerEmail: subForm.ownerEmail.trim(),
          ...(subForm.ownerPassword.trim() ? { ownerPassword: subForm.ownerPassword.trim() } : {}),
        });
        showToast(`${subForm.schoolName || subForm.ownerName} güncellendi ✓`);
      } else {
        await createSchoolSubscriber({
          schoolName: subForm.schoolName.trim(),
          ownerName: subForm.ownerName.trim(),
          ownerEmail: subForm.ownerEmail.trim(),
          ownerPassword: subForm.ownerPassword.trim(),
          planId: subForm.planId,
          subStart: subForm.start,
          subEnd: subForm.end,
          accountType: subForm.accountType,
        });
        showToast(`${subForm.schoolName} abone olarak eklendi ✓ — artık bu bilgilerle giriş yapabilir.`);
      }
      await reloadSubscribers();
      setSubModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "İşlem başarısız oldu.");
    }
  }

  async function deleteSub(sub: SchoolSubscriber) {
    if (
      !(await confirm(
        `${sub.name} adlı kurumu devre dışı bırakmak istediğinize emin misiniz? Hesap sahibi artık giriş yapamaz, ama okul verileri saklanır.`
      ))
    )
      return;
    try {
      await disableSchoolSubscriber(sub.id);
      await reloadSubscribers();
      showToast(`${sub.name} devre dışı bırakıldı.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "İşlem başarısız oldu.");
    }
  }

  async function reactivateSub(sub: SchoolSubscriber) {
    try {
      await updateSchoolSubscriber(sub.id, { status: "active" });
      await reloadSubscribers();
      showToast(`${sub.name} yeniden aktifleştirildi ✓`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "İşlem başarısız oldu.");
    }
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

  async function handlePlanSubmit(e: React.FormEvent) {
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

    try {
      if (editingPlanId !== null) {
        await updatePlan(editingPlanId, payload);
        if (payload.recommended) {
          const others = plans.filter((p) => p.id !== editingPlanId && p.recommended);
          await Promise.all(others.map((p) => updatePlan(p.id, { recommended: false })));
        }
        showToast(`${payload.name} planı güncellendi ✓`);
      } else {
        await addPlan(payload);
        if (payload.recommended) {
          const others = plans.filter((p) => p.recommended);
          await Promise.all(others.map((p) => updatePlan(p.id, { recommended: false })));
        }
        showToast(`${payload.name} planı eklendi ✓`);
      }
      await reloadPlans();
      setPlanModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "İşlem başarısız oldu.");
    }
  }

  async function deletePlan(plan: Plan) {
    if (!(await confirm(`"${plan.name}" planını silmek istediğinize emin misiniz?`))) return;
    try {
      await deletePlanAdmin(plan.id);
      await reloadPlans();
      showToast(`${plan.name} planı silindi.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Plan silinemedi.");
    }
  }

  // ===== RAPOR İNDİR (PDF) =====
  async function downloadReport() {
    const { downloadPdfReport } = await import("@/lib/pdf-report");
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
          columns: ["Okul", "Yönetici", "E-posta", "Plan", "Başlangıç", "Bitiş", "Durum"],
          rows: subscribers.map((s) => [
            s.name,
            s.ownerName ?? "-",
            s.ownerEmail ?? "-",
            s.planName ?? "-",
            formatDate(s.subStart),
            formatDate(s.subEnd),
            statusMap[s.status].text,
          ]),
        },
      ],
      filename: "abone-raporu.pdf",
    });
  }

  const inputCls = "w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900";
  const labelCls = "block text-slate-700 font-medium mb-1";

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 p-6 flex items-center justify-center">
        <p className="text-sm text-slate-500">Yükleniyor…</p>
      </div>
    );
  }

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
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-slate-900">{sub.name}</span>
                          {sub.accountType === "bireysel_kocluk" && (
                            <span className="text-[9px] px-1 py-0.5 border font-mono uppercase bg-blue-50 text-blue-700 border-blue-200">Koç</span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500">{sub.ownerName ?? "-"}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{sub.ownerEmail ?? "-"}</div>
                      </td>
                      <td className="p-2">
                        <span
                          className={`text-[10px] px-1.5 py-0.5 border font-mono ${
                            sub.planName === "Temel"
                              ? "bg-slate-200 text-slate-700 border-slate-300"
                              : "bg-slate-900 text-white border-slate-900"
                          }`}
                        >
                          {sub.planName ?? "-"}
                        </span>
                      </td>
                      <td className="p-2 font-mono text-slate-600">{formatDate(sub.subStart)}</td>
                      <td className="p-2 font-mono text-slate-600">{formatDate(sub.subEnd)}</td>
                      <td className="p-2">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 border uppercase ${status.cls}`}>{status.text}</span>
                      </td>
                      <td className="p-2 text-right whitespace-nowrap">
                        <button onClick={() => openEditSub(sub)} className="text-slate-600 hover:text-slate-900 mr-2">
                          Düzenle
                        </button>
                        {sub.status === "expired" ? (
                          <button onClick={() => reactivateSub(sub)} className="text-emerald-600 hover:text-emerald-800">
                            Yeniden Aktifleştir
                          </button>
                        ) : (
                          <button onClick={() => deleteSub(sub)} className="text-red-600 hover:text-red-800">
                            Sil
                          </button>
                        )}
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
                  const count = subscribers.filter((s) => s.planId === plan.id).length;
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
          {editingSubId === null && (
            <div>
              <label className={labelCls}>Okul/Kurum Adı *</label>
              <input
                type="text"
                value={subForm.schoolName}
                onChange={(e) => setSubForm((prev) => ({ ...prev, schoolName: e.target.value }))}
                required
                placeholder="Örn: Yıldız Dershanesi"
                className={inputCls}
              />
            </div>
          )}
          <div>
            <label className={labelCls}>Ad Soyad (Yönetici) *</label>
            <input
              type="text"
              value={subForm.ownerName}
              onChange={(e) => setSubForm((prev) => ({ ...prev, ownerName: e.target.value }))}
              required
              placeholder="Örn: Ahmet Yılmaz"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>E-posta *</label>
            <input
              type="text"
              value={subForm.ownerEmail}
              onChange={(e) => setSubForm((prev) => ({ ...prev, ownerEmail: e.target.value }))}
              required
              placeholder="ornek@dershane.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>
              Şifre {editingSubId === null && "*"}{" "}
              <span className="text-slate-400 font-normal">
                {editingSubId === null
                  ? "(bu bilgiyle panele giriş yapar)"
                  : "(değiştirmek istemiyorsanız boş bırakın)"}
              </span>
            </label>
            <input
              type="text"
              value={subForm.ownerPassword}
              onChange={(e) => setSubForm((prev) => ({ ...prev, ownerPassword: e.target.value }))}
              required={editingSubId === null}
              placeholder="Örn: dershane2026"
              className={`${inputCls} font-mono`}
            />
            {editingSubId !== null && (
              <p className="text-[10px] text-slate-400 mt-1">
                Mevcut şifre burada gösterilemez — Supabase Auth şifreleri tek yönlü (hash) sakladığından hiçbir yerde
                düz metin olarak okunamaz. Sadece yeni bir şifre belirleyebilirsiniz.
              </p>
            )}
          </div>
          <div>
            <label className={labelCls}>Plan *</label>
            <select
              value={subForm.planId}
              onChange={(e) => setSubForm((prev) => ({ ...prev, planId: e.target.value }))}
              required
              className={inputCls}
            >
              <option value="">Plan Seçiniz...</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>
              Hesap Türü{" "}
              <span className="text-slate-400 font-normal">(birebir koçlar için sayfa görünümü sadeleşir)</span>
            </label>
            <select
              value={subForm.accountType}
              onChange={(e) => setSubForm((prev) => ({ ...prev, accountType: e.target.value as SchoolAccountType }))}
              className={inputCls}
            >
              <option value="dershane">{ACCOUNT_TYPE_LABEL.dershane}</option>
              <option value="bireysel_kocluk">{ACCOUNT_TYPE_LABEL.bireysel_kocluk}</option>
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
          {editingSubId !== null && (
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
                &quot;Yenileme Bekliyor&quot; veya &quot;Süresi Doldu&quot; durumundaki hesaplar giriş ekranında engellenir.
              </p>
            </div>
          )}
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

      <Toast message={toast} />
      {ConfirmDialog}
    </div>
  );
}
