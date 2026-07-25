# Dershane — Rehberlik & Takip Sistemi

7 HTML tasarımından dönüştürülmüş, birbirine bağlı çalışan Next.js uygulaması + **Deneme Sonucu Yükleme**, **Admin Paneli** ve **giriş sistemi**.

## Kurulum

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın. Giriş ekranına yönlendirileceksiniz.

### Demo hesaplar

| Rol | E-posta | Şifre |
|---|---|---|
| Öğretmen | `ogretmen@dershane.com` | `ogretmen123` |
| Admin | `admin@dershane.com` | `admin123` |

> Bu hesaplar `lib/auth.ts` içinde sabit (hardcoded) tanımlıdır — henüz bir kullanıcı veritabanı/backend yok. Gerçek kullanıcılarla üretime almadan önce bu listeyi bir veritabanına ve şifreleri hash'lenmiş saklamaya taşımanız gerekir.

## Giriş Sistemi

- `/login` — e-posta/şifre formu. Giriş başarılı olursa `dershane_session` çerezine `{email, name, role}` yazılır.
- `proxy.ts` (proje kökünde, Next.js 16'nın "middleware" yerine geçen dosya adı) her istekte bu çerezi kontrol eder:
  - `/` her zaman herkese açıktır (giriş yapmış olsun ya da olmasın, hiçbir yönlendirme yapılmaz) — tanıtım sitesi.
  - Diğer her rotada çerez yoksa → `/login`'e yönlendirir.
  - `role: "teacher"` → sadece öğretmen sayfalarına girebilir, `/admin`'e giderse `/panel`'e atılır.
  - `role: "admin"` → sadece `/admin`'e girebilir, diğer tüm korumalı sayfalara giderse `/admin`'e atılır.
  - Zaten giriş yapmış biri `/login`'e giderse kendi paneline (`/panel` veya `/admin`) yönlendirilir.
- Sidebar'daki ve Admin Paneli'ndeki **Çıkış Yap** butonu çerezi temizleyip `/login`'e döner.
- İki sabit demo hesabın yanı sıra, **Admin Paneli'nde oluşturulan her abone gerçek bir giriş hesabıdır** (`lib/subscribers.ts`, localStorage'da saklanır):
  - Abone eklerken girilen e-posta/şifre ile doğrudan öğretmen paneline giriş yapılabilir.
  - Bir abone silindiğinde o hesapla giriş yapılamaz (e-posta/şifre hatalı hatası döner).
  - Abone durumu **"Yenileme Bekliyor"** veya **"Süresi Doldu"** ise, doğru şifre girilse bile giriş ekranında bir popup ile engellenir ve panele erişilemez.
  - Bir abonenin bitiş tarihi geçtiğinde sistem durumu otomatik olarak **"Süresi Doldu"**ya çevirir (admin paneli her açıldığında ve her giriş denemesinde kontrol edilir).
  - Admin, her abonenin şifresini abone listesinde e-postanın hemen altında düz metin olarak görebilir (backend/hash olmadığı için — bkz. yukarıdaki not).

## Admin Paneli — Plan Yönetimi

- Her plana bir **öğrenci sınırı** tanımlanabilir (sayısal veya "Sınırsız" işaretlenerek).
- Abone/Plan Ekle, Düzenle, Sil butonlarının hepsi gerçek CRUD işlemleri yapar (localStorage'a kalıcı olarak yazılır).
- Kullanımda olan bir plan silinmeye çalışılırsa (o plana bağlı abone varsa) engellenir.
- Üstteki istatistik kartları (Toplam/Aktif Abone, Aylık Gelir) abone ve plan verisinden **canlı hesaplanır**.

## PDF Raporları

Hem öğretmen panelindeki (Genel Bakış, Ayarlar → Fatura Geçmişi, Sınıflar → Sınıf Raporu) hem admin panelindeki (Abone Raporu) **Rapor İndir / PDF Dışa Aktar** butonları, `lib/pdf-report.ts` üzerinden gerçek, düzgün biçimlendirilmiş PDF dosyaları üretir:

- Tablo başlıkları, zebra desenli satırlar, üst özet kartları ve sayfa numaralı alt bilgi içerir.
- Türkçe karakterler (ç, ğ, ı, ö, ş, ü, İ) doğru render edilir — jsPDF'in varsayılan Helvetica/Times/Courier fontları bu karakterleri desteklemediği için Roboto fontu TTF olarak PDF'e gömülüdür (`lib/fonts/roboto-regular.ts`, `roboto-bold.ts`).

## Tanıtım Sitesi (`/`)

- Herkese açık; giriş gerektirmez. Hero, özellikler, fiyatlandırma, iletişim ve bir "Örnek Dashboard" galerisi bölümlerinden oluşur.
- **Fiyatlandırma bölümü canlıdır**: kartlar `lib/plans.ts`'ten okunur, admin panelinde bir planın adı/fiyatı/öğrenci sınırı/"Önerilen" durumu değiştirildiğinde site anında günceli gösterir (sayfa yenilendiğinde veya `dershane-plans-updated` olayıyla).
- **Hızlı İletişim** formu artık gerçekten çalışır: gönderilen mesajlar `lib/contact-messages.ts` ile localStorage'a kaydedilir ve Admin Paneli'ndeki **Hızlı İletişim Mesajları** bölümünde anında görünür (silinebilir).
- **Örnek Dashboard** kartına tıklanınca `/?gallery=true` adresine gerçek bir sayfa navigasyonu yapılır ve 8 modülün örnek önizlemesi gösterilir; "Ana Sayfaya Dön" ile `/`'e geri dönülür. (Bilerek `useSearchParams`/client-router yerine düz `<a>` linkleri kullanıldı — Next.js 16'da `useSearchParams` + tam sayfa `Suspense` kombinasyonu sayfanın kalıcı olarak gizli kalmasına yol açan bir hataya sebep oluyordu.)
- "Giriş Yap" başlıktaki linki doğrudan `/login`'e gider.

## Sayfalar

| Rota | Tasarım | Açıklama |
|---|---|---|
| `/` | 🆕 Site.html | **Herkese açık** tanıtım/pazarlama sitesi (giriş şart değil) |
| `/login` | 🆕 | Giriş ekranı |
| `/panel` | Ana Ekran.html | Genel bakış (dashboard) — öğretmen paneli |
| `/sinavlar` | Denemeler.html | Deneme listesi + filtreler |
| `/sinavlar/upload` | 🆕 | Deneme sonucu yükleme (Excel/CSV/PDF, çoklu sınıf) |
| `/sinavlar/[id]` | Sınav Detayı.html | Sıralanabilir tablo + grafikler |
| `/odevler` | Ödevler Bölümü.html | Ödev yönetimi (oluştur, filtrele, takip et) |
| `/ogrenci/[id]` | Öğrenci Ekranı.html | Öğrenci profili |
| `/siniflar` | Sınıflar.html | Sınıf listesi + sınıf detayı, öğrenci/sınıf ekleme |
| `/ayarlar` | Ayarlar.html | Kurum bilgileri, abonelik, Plan Yükselt modalı |
| `/admin` | 🆕 Admin Paneli.html | Abone/plan yönetimi, sistem istatistikleri |

## Deneme Sonucu Yükleme

1. `/sinavlar` sayfasında **Deneme Sonucu Yükle** butonuna tıklayın.
2. Deneme adı, tarih, tür (TYT/AYT) ve bir veya birden fazla sınıf seçin (bir denemeye birden fazla sınıf girmiş olabilir).
3. `.xlsx`, `.xls`, `.csv` veya `.pdf` dosyasını sürükleyip bırakın (örnek: `ornek-sonuclar.csv`).
4. Önizlemede eşleşen ✅ ve eşleşmeyen ⚠️ öğrencileri kontrol edin.
5. **Yükle ve Kaydet** — sonuçlar kaydedilir ve deneme detay sayfası açılır.

### Dosya formatı

```csv
ÖğrenciNo,AdSoyad,Türkçe,Matematik,Sosyal,Fen
1042,Ahmet Yılmaz,32.5,28.0,15.0,13.7
```

Sütun başlıkları esnektir (`OgrenciNo`, `Okul No`, `Ad Soyad` vb. de tanınır). PDF desteği yalnızca düzenli sütunlu (isim + 4 ondalık net) tablolar için çalışır; taranmış/görsel PDF'lerde veya düzensiz layout'larda satırlar okunamayabilir.

### Eşleştirme mantığı

1. **Okul numarası** ile birebir arama (`students.schoolNo`, seçilen sınıflardan bağımsız, tüm öğrenciler içinde)
2. Bulunamazsa seçilen sınıf(lar) içinde **normalize edilmiş isim** ile tam eşleşme (Türkçe karakterler ç→c, ğ→g... dönüştürülür)
3. Bulunamazsa **benzer isim** (Levenshtein mesafesi ≤ 2)
4. Yine bulunamazsa "Bulunamayan Öğrenciler" listesinde gösterilir

9. ve 10. sınıflar gerçek sınav sisteminde AYT'ye girmediği için, seçilen sınıflardan herhangi biri 9-10. sınıfsa Sınav Türü otomatik TYT'ye kilitlenir.

## Teknik Notlar

- **Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4**
- Tailwind 4 kullanıldığı için ayrı bir `tailwind.config.js` yoktur; yapılandırma `app/globals.css` içindedir (v4'te CSS-tabanlı config standarttır).
- Grafikler harici kütüphane yerine hafif SVG bileşenleriyle çizilir (`components/ui/Charts.tsx`).
- Veriler `data/*.json` dosyalarından gelir. Yüklenen deneme sonuçları ve ayarlar tarayıcının `localStorage`'ında saklanır (backend yoktur); sayfa yenilense de kalır.
- Excel okuma: `xlsx` (SheetJS), CSV okuma: `papaparse`, PDF okuma: `pdfjs-dist` (best-effort metin/tablo çıkarımı), PDF **üretme**: `jspdf` + `jspdf-autotable` (gömülü Roboto fontu ile Türkçe destekli).
- İkonlar: `lucide-react`.
- Giriş oturumu `dershane_session` adlı (httpOnly olmayan) bir çerezde tutulur; hem istemci bileşenleri hem de `proxy.ts` bunu okur.

## Proje Yapısı

```
proxy.ts                       # 🆕 Giriş/rol yönlendirme (Next.js 16 "middleware" karşılığı)
app/
├── layout.tsx                 # Sade html/body kabuğu
├── page.tsx                    # 🆕 Herkese açık tanıtım sitesi ("/")
├── login/page.tsx             # 🆕 Giriş ekranı
├── admin/page.tsx             # 🆕 Admin Paneli
├── (panel)/                   # 🆕 Öğretmen paneli route group (Sidebar'lı)
│   ├── layout.tsx             # Sidebar + ana çerçeve
│   ├── panel/page.tsx          # 🆕 Genel Bakış ("/panel")
│   ├── sinavlar/
│   │   ├── page.tsx           # Deneme listesi
│   │   ├── upload/page.tsx    # Deneme yükleme (çoklu sınıf, xlsx/csv/pdf)
│   │   └── [id]/page.tsx      # Deneme detayı
│   ├── odevler/page.tsx
│   ├── ogrenci/[id]/page.tsx
│   ├── siniflar/page.tsx
│   └── ayarlar/page.tsx
components/
├── layout/Sidebar.tsx
└── ui/
    ├── Modal.tsx
    ├── PlanUpgradeModal.tsx    # 🆕 Plan Yükselt modalı
    └── Charts.tsx              # SVG Line/Bar chart
data/                           # students, classes, exams, exam-results, homeworks, settings
lib/
├── auth.ts                     # Sabit demo hesapları (öğretmen/admin)
├── session.ts                  # Oturum çerezi (client tarafı)
├── subscribers.ts               # 🆕 Abone hesapları (localStorage) + otomatik süre kontrolü
├── plans.ts                     # 🆕 Planlar (localStorage), öğrenci sınırı dahil — site fiyatlandırması da buradan okur
├── contact-messages.ts          # 🆕 Sitedeki "Hızlı İletişim" formu mesajları (localStorage)
├── pdf-report.ts                 # 🆕 Türkçe destekli PDF rapor üretici (jsPDF + gömülü Roboto)
├── fonts/roboto-regular.ts       # 🆕 Base64 TTF (PDF için gömülü font)
├── fonts/roboto-bold.ts          # 🆕 Base64 TTF (PDF için gömülü font)
├── data.ts                     # Veri erişimi + localStorage birleştirme
├── settings.ts                 # Kurum ayarları (localStorage)
├── excel-parser.ts             # xlsx/csv/pdf okuma
├── student-matcher.ts          # Okul no + fuzzy isim eşleştirme (çoklu sınıf destekli)
└── types.ts
```
