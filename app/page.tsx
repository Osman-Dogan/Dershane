"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Eye,
  GraduationCap,
  LayoutDashboard,
  LineChart,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  Phone,
  Shield,
  Users,
} from "lucide-react";
import { getPlansAdmin, type Plan } from "@/lib/plans-admin";
import { addContactMessageAdmin } from "@/lib/contact-messages-admin";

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
    <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary text-white flex items-center justify-center font-bold text-sm rounded-xl">D</div>
          <div>
            <span className="font-bold text-primary text-lg tracking-tight">Dershane</span>
            <span className="text-[10px] bg-background border border-border text-secondary px-1.5 py-0.5 rounded-full ml-1">v1.0</span>
          </div>
        </div>
        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-secondary">
          <a href="#ozellikler" onClick={(e) => { e.preventDefault(); scrollToId("#ozellikler"); }} className="hover:text-primary transition-colors">Özellikler</a>
          <a href="#fiyatlandirma" onClick={(e) => { e.preventDefault(); scrollToId("#fiyatlandirma"); }} className="hover:text-primary transition-colors">Fiyatlandırma</a>
          <a href="#iletisim" onClick={(e) => { e.preventDefault(); scrollToId("#iletisim"); }} className="hover:text-primary transition-colors">İletişim</a>
          <Link href="/login" className="text-primary font-bold hover:underline">Giriş Yap</Link>
          <a
            href="#fiyatlandirma"
            onClick={(e) => { e.preventDefault(); scrollToId("#fiyatlandirma"); }}
            className="bg-olive text-white hover:bg-opacity-90 px-4 py-1.5 text-xs font-semibold rounded-full transition-colors"
          >
            Üye Ol
          </a>
        </nav>
        <button className="md:hidden text-primary" onClick={onMenuToggle}>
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
    <div className="md:hidden border-b border-border bg-card">
      <div className="px-6 py-3 space-y-2 text-xs font-medium text-secondary">
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            onClick={(e) => { e.preventDefault(); scrollToId(l.href); onClose(); }}
            className="block py-1.5 hover:text-primary"
          >
            {l.label}
          </a>
        ))}
        <Link href="/login" onClick={onClose} className="block py-1.5 text-primary font-bold">Giriş Yap</Link>
      </div>
    </div>
  );
}

function LandingPage() {
  const [showGallery, setShowGallery] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [contactForm, setContactForm] = useState({ name: "", email: "", message: "" });
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    getPlansAdmin().then(setPlans);
  }, []);

  useEffect(() => {
    setShowGallery(new URLSearchParams(window.location.search).get("gallery") === "true");
  }, []);

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) return;
    try {
      await addContactMessageAdmin({
        name: contactForm.name.trim(),
        email: contactForm.email.trim(),
        message: contactForm.message.trim(),
      });
      setContactForm({ name: "", email: "", message: "" });
      setContactSent(true);
      setTimeout(() => setContactSent(false), 3500);
    } catch {
      // Mesaj gönderilemedi; formu koru, kullanıcı tekrar deneyebilir.
    }
  }

  if (showGallery) {
    return (
      <div className="min-h-screen bg-card text-primary">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between border-b border-border pb-4 mb-8">
            <div>
              <h1 className="text-xl font-bold text-primary">Uygulama Ekran Görüntüleri</h1>
              <p className="text-xs text-secondary mt-0.5">Tüm modüllere örnek görünümler</p>
            </div>
            <a
              href="/"
              className="inline-flex items-center gap-2 text-primary font-medium border border-border px-4 py-2 text-xs hover:bg-background rounded-full transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Ana Sayfaya Dön</span>
            </a>
          </div>

          <div className="grid gap-6" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
            {galleryCards.map((card) => (
              <div key={card.title} className="border border-border bg-card rounded-2xl shadow-soft overflow-hidden hover:-translate-y-1 hover:border-teal hover:shadow-hover transition-all">
                <div className="h-[150px] bg-background border-b border-border p-3 flex flex-col justify-center gap-1.5">
                  {card.preview}
                </div>
                <div className="p-4 space-y-1">
                  <h3 className="text-sm font-bold text-primary">{card.title}</h3>
                  <p className="text-xs text-secondary">{card.desc}</p>
                  <span className="inline-block text-[10px] bg-background border border-border px-2 py-0.5 rounded-full text-secondary">{card.tag}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 border-t border-border pt-4 text-[11px] text-stone text-center">
            Tüm ekranlar örnek amaçlıdır. Gerçek uygulama görselleri farklılık gösterebilir.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-card text-primary">
      <Header onMenuToggle={() => setMenuOpen((v) => !v)} />
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />

      {/* HERO */}
      <section className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-20 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h1 className="text-4xl md:text-5xl font-bold text-primary leading-tight">
              Rehberlik &<br />Takip Sistemi
            </h1>
            <p className="text-sm text-secondary mt-4 max-w-md">
              Öğrenci gelişimini anlık takip edin, sınav sonuçlarını analiz edin, ödevleri yönetin ve
              veli iletişimini güçlendirin. Tüm işlemler tek bir platformda.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <a
                href="#fiyatlandirma"
                onClick={(e) => { e.preventDefault(); scrollToId("#fiyatlandirma"); }}
                className="bg-olive text-white hover:bg-opacity-90 px-6 py-2.5 text-sm font-semibold rounded-full transition-colors"
              >
                Hemen Başla
              </a>
              <a
                href="#ozellikler"
                onClick={(e) => { e.preventDefault(); scrollToId("#ozellikler"); }}
                className="bg-transparent text-primary border border-border hover:border-teal hover:bg-background px-6 py-2.5 text-sm font-medium rounded-full transition-colors"
              >
                Daha Fazla Bilgi
              </a>
            </div>
            <p className="text-[11px] text-stone mt-4">14 gün ücretsiz deneme · İptal etme özgürlüğü</p>
          </div>

          <a
            href="/?gallery=true"
            className="block bg-background border-2 border-border rounded-2xl p-6 transition-all hover:border-teal hover:shadow-hover"
          >
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <LayoutDashboard className="w-4 h-4 text-teal" />
                  <span className="text-xs font-bold uppercase tracking-wider text-secondary">Dashboard</span>
                  <span className="text-[9px] bg-background border border-border text-secondary px-1.5 py-0.5 rounded-full">Canlı Önizleme</span>
                </div>
                <span className="text-[10px] text-stone">Örnek</span>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-3">
                <div className="bg-card border border-border rounded-xl p-2 text-center">
                  <div className="text-[9px] text-secondary font-medium">Öğrenci</div>
                  <div className="text-base font-bold text-primary">340 <span className="text-[9px] text-olive font-medium">▲%8</span></div>
                </div>
                <div className="bg-card border border-border rounded-xl p-2 text-center">
                  <div className="text-[9px] text-secondary font-medium">Etüt</div>
                  <div className="text-base font-bold text-primary">12 <span className="text-[9px] text-stone font-medium">/14</span></div>
                </div>
                <div className="bg-card border border-border rounded-xl p-2 text-center">
                  <div className="text-[9px] text-secondary font-medium">Deneme</div>
                  <div className="text-base font-bold text-primary">2 <span className="text-[9px] text-stone font-medium">bu hafta</span></div>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-3 flex-1">
                <div className="col-span-3 bg-card border border-border rounded-xl p-2">
                  <div className="flex items-center justify-between border-b border-background pb-1 mb-1">
                    <span className="text-[8px] font-bold uppercase tracking-wider text-secondary flex items-center gap-1">
                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-bordo"></span> Acil
                    </span>
                    <span className="text-[7px] text-stone underline">Tümü</span>
                  </div>
                  <div className="space-y-1 text-[9px]">
                    <div className="flex items-center justify-between"><span className="font-medium text-primary">A. Yılmaz</span><span className="bg-amber-50 text-amber-700 px-1.5 py-0.5 text-[7px] font-semibold rounded-full">%34</span></div>
                    <div className="flex items-center justify-between"><span className="font-medium text-primary">Z. Kara</span><span className="bg-amber-50 text-amber-700 px-1.5 py-0.5 text-[7px] font-semibold rounded-full">%41</span></div>
                    <div className="flex items-center justify-between"><span className="font-medium text-primary">M. Demir</span><span className="bg-amber-50 text-amber-700 px-1.5 py-0.5 text-[7px] font-semibold rounded-full">%39</span></div>
                  </div>
                </div>

                <div className="col-span-2 bg-card border border-border rounded-xl p-2">
                  <div className="border-b border-background pb-1 mb-1">
                    <span className="text-[8px] font-bold uppercase tracking-wider text-secondary">Bugün</span>
                  </div>
                  <div className="space-y-1 text-[9px]">
                    <div><span className="text-stone">09:00</span> <span className="text-primary">Matematik</span></div>
                    <div><span className="text-stone">11:30</span> <span className="text-primary">TYT Deneme</span></div>
                    <div><span className="text-stone">13:00</span> <span className="text-primary">Fizik Etüt</span></div>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2 border-t border-border flex justify-between items-center">
                <span className="text-[8px] text-stone italic flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  Örnek ekranlar
                </span>
                <span className="text-[8px] font-medium text-teal">Tüm Ekranları Gör →</span>
              </div>
            </div>
          </a>
        </div>
      </section>

      {/* ÖZELLİKLER */}
      <section id="ozellikler" className="bg-background border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-bold text-primary text-center">Neden Dershane?</h2>
          <p className="text-xs text-secondary text-center mt-2">Rehberlik öğretmenleri için özel olarak tasarlanmış araçlar</p>
          <div className="grid md:grid-cols-3 gap-6 mt-10">
            {features.map((f) => (
              <div key={f.title} className="bg-card border border-border rounded-2xl shadow-soft p-6 space-y-2">
                <f.icon className="w-6 h-6 text-teal" />
                <h3 className="text-sm font-bold text-primary">{f.title}</h3>
                <p className="text-xs text-secondary">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FİYATLANDIRMA */}
      <section id="fiyatlandirma" className="bg-card border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-bold text-primary text-center">Fiyatlandırma</h2>
          <p className="text-xs text-secondary text-center mt-2">İhtiyacınıza uygun planı seçin.</p>
          <div className="grid md:grid-cols-3 gap-6 mt-10">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl p-6 space-y-3 relative border transition-all hover:border-teal hover:shadow-hover ${
                  plan.recommended ? "border-teal bg-sage/30 shadow-soft" : "border-border bg-card shadow-soft"
                }`}
              >
                {plan.recommended && (
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-teal text-white text-[9px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    Popüler
                  </span>
                )}
                <div>
                  <span className="text-sm font-bold text-primary">{plan.name}</span>
                  <div className="text-2xl font-bold text-primary mt-2">₺ {plan.price.toLocaleString("tr-TR")}</div>
                  <span className="text-[10px] text-secondary">/ ay</span>
                </div>
                <ul className="space-y-1.5 text-xs text-secondary">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-olive shrink-0" />
                    {plan.studentLimit !== null ? `${plan.studentLimit} öğrenci` : "Sınırsız öğrenci"}
                  </li>
                  {plan.desc && (
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-olive shrink-0" />
                      {plan.desc}
                    </li>
                  )}
                </ul>
                <button
                  onClick={() => scrollToId("#iletisim")}
                  className="w-full bg-olive text-white hover:bg-opacity-90 py-2 text-xs font-semibold rounded-full transition-colors"
                >
                  Satın Al
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* İLETİŞİM */}
      <section id="iletisim" className="bg-background border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-16 grid md:grid-cols-2 gap-12">
          <div>
            <h2 className="text-2xl font-bold text-primary">İletişim</h2>
            <p className="text-xs text-secondary mt-2">Sorularınız için bize ulaşın.</p>
            <div className="mt-6 space-y-4 text-sm">
              <div className="flex items-center gap-3"><Phone className="w-4 h-4 text-teal" /><span className="text-primary">+90 312 555 44 33</span></div>
              <div className="flex items-center gap-3"><Mail className="w-4 h-4 text-teal" /><span className="text-primary">info@dershane.com.tr</span></div>
              <div className="flex items-center gap-3"><MapPin className="w-4 h-4 text-teal" /><span className="text-primary">Çankaya / Ankara</span></div>
            </div>
          </div>
          <div className="bg-card border border-border rounded-2xl shadow-soft p-6">
            <h3 className="text-sm font-semibold text-primary">Hızlı İletişim</h3>
            <form onSubmit={handleContactSubmit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block text-secondary font-medium mb-1">Ad Soyad</label>
                <input
                  type="text"
                  value={contactForm.name}
                  onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ahmet Yılmaz"
                  className="w-full border border-border p-2.5 rounded-xl bg-card focus:outline-none focus:border-teal transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-secondary font-medium mb-1">E-posta</label>
                <input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="ornek@mail.com"
                  className="w-full border border-border p-2.5 rounded-xl bg-card focus:outline-none focus:border-teal transition-colors"
                  required
                />
              </div>
              <div>
                <label className="block text-secondary font-medium mb-1">Mesaj</label>
                <textarea
                  rows={3}
                  value={contactForm.message}
                  onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Detaylarınızı yazın..."
                  className="w-full border border-border p-2.5 rounded-xl bg-card focus:outline-none focus:border-teal resize-none transition-colors"
                  required
                />
              </div>
              <button type="submit" className="bg-olive text-white hover:bg-opacity-90 w-full py-2.5 text-xs font-semibold rounded-full transition-colors">
                Gönder
              </button>
              {contactSent && (
                <p className="text-olive bg-sage p-2.5 rounded-xl text-[11px]">
                  Mesajınız gönderildi, en kısa sürede size dönüş yapacağız.
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      <footer className="bg-card border-t border-border">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col md:flex-row justify-between items-center text-[11px] text-secondary">
          <p>© 2026 Dershane</p>
          <div className="flex gap-4 mt-2 md:mt-0">
            <a href="#iletisim" onClick={(e) => { e.preventDefault(); scrollToId("#iletisim"); }} className="hover:text-primary">İletişim</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

const galleryCards = [
  {
    title: "Genel Bakış",
    desc: "KPI kartları, acil müdahale listesi, sınıf ortalamaları.",
    tag: "Ana Ekran",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-secondary uppercase tracking-wide">📊 Genel Bakış</div>
        <div className="grid grid-cols-3 gap-1">
          <div className="bg-card border border-border p-1 text-center"><span className="font-bold text-primary text-xs block">340</span><span className="text-[9px] text-secondary">Öğrenci</span></div>
          <div className="bg-card border border-border p-1 text-center"><span className="font-bold text-primary text-xs block">58.4</span><span className="text-[9px] text-secondary">Ortalama</span></div>
          <div className="bg-card border border-border p-1 text-center"><span className="font-bold text-primary text-xs block">112</span><span className="text-[9px] text-secondary">Takip</span></div>
        </div>
        <div className="h-1.5 bg-background rounded-full overflow-hidden"><div className="h-full bg-primary" style={{ width: "78%" }} /></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary min-w-[50px]">Matematik</span><span className="font-semibold text-primary">%78</span><span className="ml-auto text-[8px] px-1 bg-red-50 text-red-600 border border-red-200">Kritik</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary min-w-[50px]">Fizik</span><span className="font-semibold text-primary">%42</span><span className="ml-auto text-[8px] px-1 bg-red-50 text-red-600 border border-red-200">Acil</span></div>
      </>
    ),
  },
  {
    title: "Sınavlar",
    desc: "Sınav listesi, filtreleme, sonuç yükleme.",
    tag: "Denemeler",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-secondary uppercase tracking-wide">📝 Sınavlar</div>
        {[
          { name: "345 TYT Deneme 3", net: "58.4", type: "TYT" },
          { name: "Miray AYT Deneme 2", net: "42.0", type: "AYT" },
          { name: "3D TYT Deneme 1", net: "62.1", type: "TYT" },
          { name: "TÖDER TYT Deneme 4", net: "65.8", type: "TYT" },
        ].map((row) => (
          <div key={row.name} className="flex items-center gap-2 text-[9px]">
            <span className="text-secondary truncate">{row.name}</span>
            <span className="ml-auto font-semibold text-primary">{row.net}</span>
            <span className="text-[8px] px-1 bg-primary text-white">{row.type}</span>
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
        <div className="text-[9px] font-semibold text-secondary uppercase tracking-wide">📊 Sınav Detayı</div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Sınıf Ort.</span><span className="font-semibold text-primary">58.4</span><span className="ml-auto text-[8px] px-1 bg-primary text-white">12-A</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">En Yüksek</span><span className="font-semibold text-primary">89.2</span><span className="ml-auto text-[8px] px-1 bg-green-50 text-green-600 border border-green-200">Zeynep K.</span></div>
        <div className="h-1.5 bg-background rounded-full overflow-hidden"><div className="h-full bg-primary" style={{ width: "58%" }} /></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Türkçe</span><span className="font-semibold text-primary">32.5</span><span className="ml-auto text-secondary">Matematik</span><span className="font-semibold text-primary">28.0</span></div>
      </>
    ),
  },
  {
    title: "Ödev Yönetimi",
    desc: "Ödev oluşturma, atama, durum takibi.",
    tag: "Ödevler",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-secondary uppercase tracking-wide">✅ Ödev Yönetimi</div>
        {[
          { name: "Trigonometri Testi", status: "Tamamlandı", cls: "bg-green-50 text-green-600 border-green-200" },
          { name: "Magnetizma Fasikülü", status: "Devam", cls: "bg-amber-50 text-amber-600 border-amber-200" },
          { name: "Paragraf Çalışması", status: "Gecikti", cls: "bg-red-50 text-red-600 border-red-200" },
          { name: "Olasılık Testi", status: "Devam", cls: "bg-amber-50 text-amber-600 border-amber-200" },
        ].map((row) => (
          <div key={row.name} className="flex items-center gap-2 text-[9px]">
            <span className="text-secondary truncate">{row.name}</span>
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
        <div className="text-[9px] font-semibold text-secondary uppercase tracking-wide">👤 Öğrenci Profili</div>
        <div className="flex items-center gap-2 text-[9px]"><span className="font-bold text-primary">Ahmet Yılmaz</span><span className="ml-auto text-[8px] px-1 bg-primary text-white">12-A</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">TYT</span><span className="font-semibold text-primary">74.5</span><span className="ml-auto text-[8px] px-1 bg-green-50 text-green-600 border border-green-200">▲ +3.2</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">AYT</span><span className="font-semibold text-primary">48.2</span><span className="ml-auto text-[8px] px-1 bg-red-50 text-red-600 border border-red-200">▼ -1.5</span></div>
        <div className="h-1.5 bg-background rounded-full overflow-hidden"><div className="h-full bg-primary" style={{ width: "78%" }} /></div>
      </>
    ),
  },
  {
    title: "Sınıflar",
    desc: "Sınıf listesi, öğrenci ekleme, detaylı görünüm.",
    tag: "Sınıflar",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-secondary uppercase tracking-wide">🏫 Sınıflar</div>
        {[
          { name: "12-A", count: "4 öğrenci" },
          { name: "12-B", count: "2 öğrenci" },
          { name: "11-A", count: "2 öğrenci" },
          { name: "10-A", count: "1 öğrenci" },
        ].map((row) => (
          <div key={row.name} className="flex items-center gap-2 text-[9px]">
            <span className="font-bold text-primary">{row.name}</span>
            <span className="ml-auto text-secondary">{row.count}</span>
            <span className="text-[8px] px-1 bg-primary text-white">Detay</span>
          </div>
        ))}
        <div className="text-[8px] text-stone">+4 sınıf daha</div>
      </>
    ),
  },
  {
    title: "Ayarlar",
    desc: "Kurum bilgileri, görünüm, abonelik yönetimi.",
    tag: "Ayarlar",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-secondary uppercase tracking-wide">⚙️ Ayarlar</div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Kurum</span><span className="ml-auto font-semibold text-primary">Dershane Lisesi</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Plan</span><span className="ml-auto text-[8px] px-1 bg-primary text-white">Pro</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Kontenjan</span><span className="ml-auto font-semibold text-primary">42 / 100</span></div>
        <div className="h-1.5 bg-background rounded-full overflow-hidden"><div className="h-full bg-primary" style={{ width: "42%" }} /></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Fatura</span><span className="ml-auto text-[8px] px-1 bg-green-50 text-green-600 border border-green-200">Ödendi</span></div>
      </>
    ),
  },
  {
    title: "Admin Paneli",
    desc: "Abone listesi, plan yönetimi, istatistikler.",
    tag: "Admin",
    preview: (
      <>
        <div className="text-[9px] font-semibold text-secondary uppercase tracking-wide">👑 Admin Paneli</div>
        <div className="grid grid-cols-3 gap-1">
          <div className="bg-card border border-border p-1 text-center"><span className="font-bold text-primary text-xs block">47</span><span className="text-[9px] text-secondary">Abone</span></div>
          <div className="bg-card border border-border p-1 text-center"><span className="font-bold text-primary text-xs block">38</span><span className="text-[9px] text-secondary">Aktif</span></div>
          <div className="bg-card border border-border p-1 text-center"><span className="font-bold text-primary text-xs block">₺26K</span><span className="text-[9px] text-secondary">Gelir</span></div>
        </div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Pro</span><span className="ml-auto text-secondary">23 abone</span><span className="text-[8px] px-1 bg-primary text-white">Popüler</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Temel</span><span className="ml-auto text-secondary">12 abone</span></div>
        <div className="flex items-center gap-2 text-[9px]"><span className="text-secondary">Kurumsal</span><span className="ml-auto text-secondary">12 abone</span></div>
      </>
    ),
  },
];

export default function SitePage() {
  return <LandingPage />;
}
