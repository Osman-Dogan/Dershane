// Bilinçli olarak hiçbir şeyi önbelleğe almıyoruz — bu uygulama oturuma bağlı,
// sürekli değişen (RLS ile kapsamlı) veri gösteriyor; yanlışlıkla bir
// kullanıcının verisini başka birine göstermemek için service worker sadece
// PWA kurulabilirlik şartını karşılıyor, her istek doğrudan ağa gidiyor.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // no-op: passthrough to network
});
