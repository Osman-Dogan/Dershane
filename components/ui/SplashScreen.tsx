"use client";

// Uygulama ilk açılışında (hard reload / yeni sekme) gösterilen tam ekran
// yükleme ekranı. Mockup: Yükleme Ekranı.html — sabit 3sn'lik sahte animasyon
// yerine burada süre belirsiz (indeterminate) bir CSS animasyonu kullanılır,
// gerçek prefetch bitince (fadeOut=true) kayboluyor.
export default function SplashScreen({ fadeOut }: { fadeOut: boolean }) {
  return (
    <div
      role="status"
      aria-label="Yükleniyor"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white transition-opacity duration-[400ms] ease-out ${
        fadeOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-[72px] h-[72px] text-slate-900"
      >
        <path d="M12 2L2 7l10 5 10-5-10-5z" />
        <path d="M2 17l10 5 10-5" />
        <path d="M2 12l10 5 10-5" />
      </svg>
      <div className="mt-9 w-[210px] h-[3px] bg-slate-200 overflow-hidden relative">
        <div className="absolute inset-y-0 w-1/3 bg-slate-900 animate-splash-progress" />
      </div>
    </div>
  );
}
