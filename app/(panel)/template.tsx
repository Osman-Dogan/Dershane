// Next.js "template" özel dosyası: layout.tsx'in aksine, aynı segment
// içinde bile her navigasyonda yeniden mount edilir — bu da CSS animasyonunun
// her sayfa geçişinde yeniden tetiklenmesini sağlıyor (Sidebar'daki linke,
// bir öğrenci/deneme/öğretmen adına tıklayınca yeni sayfa hep hafifçe
// belirerek açılsın istendi). AuthGuard/Sidebar zaten layout.tsx'te olduğu
// için burada yeniden render olmuyor, sadece sayfa içeriği taze bir geçiş alıyor.
export default function PanelTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-content-in">{children}</div>;
}
