"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Eye,
  GraduationCap,
  LineChart,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  MousePointerClick,
  Phone,
  Shield,
  Users,
} from "lucide-react";
import { getPlans, PLANS_EVENT, type Plan } from "@/lib/plans";
import { addContactMessage } from "@/lib/contact-messages";

const features = [
  { icon: LineChart, title: "Gelişim Takibi", desc: "Öğrenci net ortalamalarını grafiklerle izleyin." },
  { icon: CheckSquare, title: "Ödev Yönetimi", desc: "Sınıfa veya öğrencilere ödev atayın." },
  { icon: GraduationCap, title: "Sınav Analizi", desc: "TYT/AYT sonuçlarını toplu yükleyin." },
  { icon: Users, title: "Sınıf Yönetimi", desc: "Sınıfları oluşturun, öğrenci ekleyin." },
  { icon: MessageSquare, title: "Veli Görüşmeleri", desc: "Görüşme notlarını kaydedin." },
  { icon: Shield, title: "Güvenli ve Hızlı", desc: "Verileriniz şifrelenir, yedeklenir." },
];

function scrollToId(id: string) {
  document.querySelector(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function Header({ onMenuToggle }: { onMenuToggle: () => void }) {
  return (
    <header className="border-b border-slate-200 bg-white sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-black text-slate-900 tracking-wider text-lg">Dershane</span>
          <span className="text-[10px] bg-slate-100 border border-slate-200 text-slate-600 px-1 font-mono">v1.0</span>
        </div>
        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
          <a href="#ozellikler" onClick={(e) => { e.preventDefault(); scrollToId("#ozellikler"); }} className="hover:text-slate-900 transition-colors">Özellikler</a>
          <a href="#fiyatlandirma" onClick={(e) => { e.preventDefault(); scrollToId("#fiyatlandirma"); }} className="hover:text-slate-900 transition-colors">Fiyatlandırma</a>
          <a href="#iletisim" onClick={(e) => { e.preventDefault(); scrollToId("#iletisim"); }} className="hover:text-slate-900 transition-colors">İletişim</a>
          <Link href="/login" className="text-slate-900 font-bold hover:underline">Giriş Yap</Link>
          <a
            href="#fiyatlandirma"
            onClick={(e) => { e.preventDefault(); scrollToId("#fiyatlandirma"); }}
            className="bg-slate-900 text-white border border-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-medium"
          >
            Üye Ol
          </a>
        </nav>
        <button className="md:hidden text-slate-900" onClick={onMenuToggle}>
          <Menu className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
}

function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  const links = [
    { href: "#ozellikler", label: "Özellikler" },
    { href: "#fiyatlandirma", label: "Fiyatlandırma" },
    { href: "#iletisim", label: "İletişim" },
  ];
  return (
    <div className="md:hidden border-b border-slate-200 bg-white">
      <div className="px-6 py-3 space-y-2 text-xs font-medium text-slate-600">
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            onClick={(e) => { e.preventDefault(); scrollToId(l.href); onClose(); }}
            className="block py-1.5 hover:text-slate-900"
          >
            {l.label}
          </a>
        ))}
        <Link href="/login" onClick={onClose} className="block py-1.5 text-slate-900 font-bold">Giriş Yap</Link>
      </div>
    </div>
  );
}

function LandingPage() {
  const [showGallery, setShowGallery] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [plans, setPlans] = useState<Plan[]>(getPlans());
  const [contactForm, setContactForm] = useState({ name: "", email: "", message: "" });
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    setPlans(getPlans());
    const onUpdate = () => setPlans(getPlans());
    window.addEventListener(PLANS_EVENT, onUpdate);
    return () => window.removeEventListener(PLANS_EVENT, onUpdate);
  }, []);

  useEffect(() => {
    setShowGallery(new URLSearchParams(window.location.search).get("gallery") === "true");
  }, []);

  function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) return;
    addContactMessage({
      name: contactForm.name.trim(),
      email: contactForm.email.trim(),
      message: contactForm.message.trim(),
    });
    setContactForm({ name: "", email: "", message: "" });
    setContactSent(true);
    setTimeout(() => setContactSent(false), 3500);
  }

  if (showGallery) {
    return (
      <div className="min-h-screen bg-white text-slate-900">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-8">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Uygulama Ekran Görüntüleri</h1>
              <p className="text-xs text-slate-500 mt-0.5">Tüm modüllere örnek görünümler</p>
            </div>
            <a
              href="/"
              className="inline-flex items-center gap-2 text-slate-900 font-medium border border-slate-200 px-4 py-1.5 text-xs hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Ana Sayfaya Dön</span>
            </a>
          </div>

          <div className="grid gap-6" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {galleryCards.map((card) => (
              <div key={card.title} className="border border-slate-200 bg-white hover:-translate-y-1 hover:border-slate-900 transition-all">
                <div className="h-[150px] bg-slate-100 border-b border-slate-200 p-3 flex flex-col justify-center gap-1.5">
                  {card.preview}
                </div>
                <div className="p-4 space-y-1">
                  <h3 className="text-sm font-bold text-slate-900">{card.title}</h3>
                  <p className="text-xs text-slate-500">{card.desc}</p>
                  <span className="inline-block text-[10px] bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-slate-600 font-mono">{card.tag}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 border-t border-slate-200 pt-4 text-[11px] text-slate-400 text-center">
            Tüm ekranlar örnek amaçlıdır. Gerçek uygulama görselleri farklılık gösterebilir.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Header onMenuToggle={() => setMenuOpen((v) => !v)} />
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />

      {/* HERO */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-20 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h1 className="text-4xl md:text-5xl font-bold text-slate-900 leading-tight">
              Rehberlik &<br />Takip Sistemi
            </h1>
            <p className="text-sm text-slate-500 mt-4 max-w-md">
              Öğrenci gelişimini anlık takip edin, sınav sonuçlarını analiz edin, ödevleri yönetin ve
              veli iletişimini güçlendirin. Tüm işlemler tek bir platformda.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <a
                href="#fiyatlandirma"
                onClick={(e) => { e.preventDefault(); scrollToId("#fiyatlandirma"); }}
                className="bg-slate-900 text-white border border-slate-900 hover:bg-slate-800 px-6 py-2.5 text-sm font-medium"
              >
                Hemen Başla
              </a>
              <a
                href="#ozellikler"
                onClick={(e) => { e.preventDefault(); scrollToId("#ozellikler"); }}
                className="bg-transparent text-slate-900 border border-slate-200 hover:border-slate-900 hover:bg-slate-50 px-6 py-2.5 text-sm font-medium"
              >
                Daha Fazla Bilgi
              </a>
            </div>
            <p className="text-[11px] text-slate-400 mt-4">14 gün ücretsiz deneme · İptal etme özgürlüğü</p>
          </div>

          <a
            href="/?gallery=true"
            className="block w-full text-left bg-slate-50 border-2 border-slate-200 p-6 relative group transition-transform hover:scale-[1.02] hover:border-slate-900"
          >
            <div className="flex flex-col items-center justify-center h-full min-h-[200px]">
              <div className="mb-3 transition-transform group-hover:scale-110">
                <LayoutDashboardIcon />
              </div>
              <span className="text-sm font-medium text-slate-700 group-hover:text-slate-900 transition-colors">Örnek Dashboard</span>
              <span className="text-xs text-slate-400 mt-1">Uygulama ana ekranını inceleyin</span>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity mt-3">
                <span className="inline-flex items-center gap-1 px-4 py-1.5 bg-slate-900 text-white text-xs font-medium border border-slate-900">
                  <Eye className="w-3.5 h-3.5" /> İncele
                </span>
              </div>
            </div>
            <div className="absolute bottom-2 right-3 flex items-center gap-1 text-[10px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
              <MousePointerClick className="w-3 h-3" /> Tıkla
            </div>
          </a>
        </div>
      </section>

      {/* ÖZELLİKLER */}
      <section id="ozellikler" className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-bold text-slate-900 text-center">Neden Dershane?</h2>
          <p className="text-xs text-slate-500 text-center mt-2">Rehberlik öğretmenleri için özel olarak tasarlanmış araçlar</p>
          <div className="grid md:grid-cols-3 gap-6 mt-10">
            {features.map((f) => (
              <div key={f.title} className="bg-white border border-slate-200 p-6 space-y-2">
                <f.icon className="w-6 h-6 text-slate-900" />
                <h3 className="text-sm font-bold text-slate-900">{f.title}</h3>
                <p className="text-xs text-slate-500">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FİYATLANDIRMA */}
      <section id="fiyatlandirma" className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-bold text-slate-900 text-center">Fiyatlandırma</h2>
          <p className="text-xs text-slate-500 text-center mt-2">İhtiyacınıza uygun planı seçin.</p>
          <div className="grid md:grid-cols-3 gap-6 mt-10">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`p-6 space-y-3 relative border transition-colors hover:border-slate-900 ${
                  plan.recommended ? "border-slate-900 bg-slate-50" : "border-slate-200 bg-white"
                }`}
              >
                {plan.recommended && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[9px] px-2 py-0.5 font-mono font-bold uppercase tracking-wider">
                    Popüler
                  </span>
                )}
                <div>
                  <span className="text-sm font-bold text-slate-900">{plan.name}</span>
                  <div className="text-2xl font-mono font-bold text-slate-900 mt-2">₺ {plan.price.toLocaleString("tr-TR")}</div>
                  <span className="text-[10px] text-slate-500">/ ay</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                    {plan.studentLimit !== null ? `${plan.studentLimit} öğrenci` : "Sınırsız öğrenci"}
                  </li>
                  {plan.desc && (
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />
                      {plan.desc}
                    </li>
                  )}
                </ul>
                <button
                  onClick={() => scrollToId("#iletisim")}
                  className="w-full bg-slate-900 text-white border border-slate-900 hover:bg-slate-800 py-2 text-xs font-medium"
                >
                  Satın Al
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* İLETİŞİM */}
      <section id="iletisim" className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16 grid md:grid-cols-2 gap-12">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">İletişim</h2>
            <p className="text-xs text-slate-500 mt-2">Sorularınız için bize ulaşın.</p>
            <div className="mt-6 space-y-4 text-sm">
              <div className="flex items-center gap-3"><Phone className="w-4 h-4 text-slate-600" /><span className="text-slate-700">+90 312 555 44 33</span></div>
              <div className="flex items-center gap-3"><Mail className="w-4 h-4 text-slate-600" /><span className="text-slate-700">info@dershane.com.tr</span></div>
              <div className="flex items-center gap-3"><MapPin className="w-4 h-4 text-slate-600" /><span className="text-slate-700">Çankaya / Ankara</span></div>
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 p-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">Hızlı İletişim</h3>
            <form onSubmit={handleContactSubmit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-medium mb-0.5">Ad Soyad</label>
                <input
                  type="text"
                  value={contactForm.name}
                  onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ahmet Yılmaz"
                  className="w-full border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-0.5">E-posta</label>
                <input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="ornek@mail.com"
                  className="w-full border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-600 font-medium mb-0.5">Mesaj</label>
                <textarea
                  rows={3}
                  value={contactForm.message}
                  onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Detaylarınızı yazın..."
                  className="w-full border border-slate-300 p-2 focus:outline-none focus:border-slate-900 resize-none"
                  required
                />
              </div>
              <button type="submit" className="bg-slate-900 text-white border border-slate-900 hover:bg-slate-800 w-full py-2 text-xs font-medium">
                Gönder
              </button>
              {contactSent && (
                <p className="text-emerald-700 bg-emerald-50 border border-emerald-200 p-2 text-[11px]">
                  Mesajınız gönderildi, en kısa sürede size dönüş yapacağız.
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col md:flex-row justify-between items-center text-[11px] text-slate-500">
          <p>© 2026 Dershane</p>
          <div className="flex gap-4 mt-2 md:mt-0">
            <a href="#iletisim" onClick={(e) => { e.preventDefault(); scrollToId("#iletisim"); }} className="hover:text-slate-900">İletişim</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function LayoutDashboardIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 group-hover:text-slate-900 transition-colors">
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </svg>
  );
}

const galleryCards = [
  {
    title: "Genel Bakış",
    desc: "KPI kartları, acil müdahale listesi, sınıf ortalamaları.",
    tag: "Ana Ekran",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide">📊 Genel Bakış</div>
        <div className="grid grid-cols-3 gap-1">
          <div className="bg-white border border-slate-200 p-1 text-center"><span className="font-bold text-slate-900 text-xs block">340</span><span className="text-[9px] text-slate-500">Öğrenci</span></div>
          <div className="bg-white border border-slate-200 p-1 text-center"><span className="font-bold text-slate-900 text-xs block">58.4</span><span className="text-[9px] text-slate-500">Ortalama</span></div>
          <div className="bg-white border border-slate-200 p-1 text-center"><span className="font-bold text-slate-900 text-xs block">112</span><span className="text-[9px] text-slate-500">Takip</span></div>
        </div>
        <div className="h-1.5 bg-slate-200 border border-slate-300"><div className="h-full bg-slate-900" style={{ width: "78%" }} /></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600 min-w-[50px]">Matematik</span><span className="font-semibold text-slate-900">%78</span><span className="ml-auto text-[8px] px-1 bg-red-50 text-red-600 border border-red-200">Kritik</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600 min-w-[50px]">Fizik</span><span className="font-semibold text-slate-900">%42</span><span className="ml-auto text-[8px] px-1 bg-red-50 text-red-600 border border-red-200">Acil</span></div>
      </>
    ),
  },
  {
    title: "Sınavlar",
    desc: "Sınav listesi, filtreleme, sonuç yükleme.",
    tag: "Denemeler",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide">📝 Sınavlar</div>
        {[
          { name: "345 TYT Deneme 3", net: "58.4", type: "TYT" },
          { name: "Miray AYT Deneme 2", net: "42.0", type: "AYT" },
          { name: "3D TYT Deneme 1", net: "62.1", type: "TYT" },
          { name: "TÖDER TYT Deneme 4", net: "65.8", type: "TYT" },
        ].map((row) => (
          <div key={row.name} className="flex items-center gap-2 text-[9px]">
            <span className="text-slate-600 truncate">{row.name}</span>
            <span className="ml-auto font-semibold text-slate-900">{row.net}</span>
            <span className="text-[8px] px-1 bg-slate-900 text-white">{row.type}</span>
          </div>
        ))}
      </>
    ),
  },
  {
    title: "Sınav Detayı",
    desc: "Öğrenci performans tablosu, net dağılımı.",
    tag: "Detay",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide">📊 Sınav Detayı</div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Sınıf Ort.</span><span className="font-semibold text-slate-900">58.4</span><span className="ml-auto text-[8px] px-1 bg-slate-900 text-white">12-A</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">En Yüksek</span><span className="font-semibold text-slate-900">89.2</span><span className="ml-auto text-[8px] px-1 bg-green-50 text-green-600 border border-green-200">Zeynep K.</span></div>
        <div className="h-1.5 bg-slate-200 border border-slate-300"><div className="h-full bg-slate-900" style={{ width: "58%" }} /></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Türkçe</span><span className="font-semibold text-slate-900">32.5</span><span className="ml-auto text-slate-600">Matematik</span><span className="font-semibold text-slate-900">28.0</span></div>
      </>
    ),
  },
  {
    title: "Ödev Yönetimi",
    desc: "Ödev oluşturma, atama, durum takibi.",
    tag: "Ödevler",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide">✅ Ödev Yönetimi</div>
        {[
          { name: "Trigonometri Testi", status: "Tamamlandı", cls: "bg-green-50 text-green-600 border-green-200" },
          { name: "Magnetizma Fasikülü", status: "Devam", cls: "bg-amber-50 text-amber-600 border-amber-200" },
          { name: "Paragraf Çalışması", status: "Gecikti", cls: "bg-red-50 text-red-600 border-red-200" },
          { name: "Olasılık Testi", status: "Devam", cls: "bg-amber-50 text-amber-600 border-amber-200" },
        ].map((row) => (
          <div key={row.name} className="flex items-center gap-2 text-[9px]">
            <span className="text-slate-600 truncate">{row.name}</span>
            <span className={`ml-auto text-[8px] px-1 border ${row.cls}`}>{row.status}</span>
          </div>
        ))}
      </>
    ),
  },
  {
    title: "Öğrenci Profili",
    desc: "Net grafikleri, ders başarıları, görüşme notları.",
    tag: "Profil",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide">👤 Öğrenci Profili</div>
        <div className="flex items-center gap-2 text-[9px]"><span className="font-bold text-slate-900">Ahmet Yılmaz</span><span className="ml-auto text-[8px] px-1 bg-slate-900 text-white">12-A</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">TYT</span><span className="font-semibold text-slate-900">74.5</span><span className="ml-auto text-[8px] px-1 bg-green-50 text-green-600 border border-green-200">▲ +3.2</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">AYT</span><span className="font-semibold text-slate-900">48.2</span><span className="ml-auto text-[8px] px-1 bg-red-50 text-red-600 border border-red-200">▼ -1.5</span></div>
        <div className="h-1.5 bg-slate-200 border border-slate-300"><div className="h-full bg-slate-900" style={{ width: "78%" }} /></div>
      </>
    ),
  },
  {
    title: "Sınıflar",
    desc: "Sınıf listesi, öğrenci ekleme, detaylı görünüm.",
    tag: "Sınıflar",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide">🏫 Sınıflar</div>
        {[
          { name: "12-A", count: "4 öğrenci" },
          { name: "12-B", count: "2 öğrenci" },
          { name: "11-A", count: "2 öğrenci" },
          { name: "10-A", count: "1 öğrenci" },
        ].map((row) => (
          <div key={row.name} className="flex items-center gap-2 text-[9px]">
            <span className="font-bold text-slate-900">{row.name}</span>
            <span className="ml-auto text-slate-600">{row.count}</span>
            <span className="text-[8px] px-1 bg-slate-900 text-white">Detay</span>
          </div>
        ))}
        <div className="text-[8px] text-slate-400">+4 sınıf daha</div>
      </>
    ),
  },
  {
    title: "Ayarlar",
    desc: "Kurum bilgileri, görünüm, abonelik yönetimi.",
    tag: "Ayarlar",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide">⚙️ Ayarlar</div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Kurum</span><span className="ml-auto font-semibold text-slate-900">Dershane Lisesi</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Plan</span><span className="ml-auto text-[8px] px-1 bg-slate-900 text-white">Pro</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Kontenjan</span><span className="ml-auto font-semibold text-slate-900">42 / 100</span></div>
        <div className="h-1.5 bg-slate-200 border border-slate-300"><div className="h-full bg-slate-900" style={{ width: "42%" }} /></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Fatura</span><span className="ml-auto text-[8px] px-1 bg-green-50 text-green-600 border border-green-200">Ödendi</span></div>
      </>
    ),
  },
  {
    title: "Admin Paneli",
    desc: "Abone listesi, plan yönetimi, istatistikler.",
    tag: "Admin",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wide">👑 Admin Paneli</div>
        <div className="grid grid-cols-3 gap-1">
          <div className="bg-white border border-slate-200 p-1 text-center"><span className="font-bold text-slate-900 text-xs block">47</span><span className="text-[9px] text-slate-500">Abone</span></div>
          <div className="bg-white border border-slate-200 p-1 text-center"><span className="font-bold text-slate-900 text-xs block">38</span><span className="text-[9px] text-slate-500">Aktif</span></div>
          <div className="bg-white border border-slate-200 p-1 text-center"><span className="font-bold text-slate-900 text-xs block">₺26K</span><span className="text-[9px] text-slate-500">Gelir</span></div>
        </div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Pro</span><span className="ml-auto text-slate-600">23 abone</span><span className="text-[8px] px-1 bg-slate-900 text-white">Popüler</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Temel</span><span className="ml-auto text-slate-600">12 abone</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-slate-600">Kurumsal</span><span className="ml-auto text-slate-600">12 abone</span></div>
      </>
    ),
  },
];

export default function SitePage() {
  return <LandingPage />;
}
