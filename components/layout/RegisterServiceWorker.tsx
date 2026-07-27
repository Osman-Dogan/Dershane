"use client";

import { useEffect } from "react";

// PWA kurulabilirlik şartlarından biri: bir fetch handler'ı olan kayıtlı bir
// service worker. public/sw.js kasıtlı olarak hiçbir şeyi önbelleğe almıyor
// (bkz. o dosyadaki not) — bu sadece kurulum şartını karşılamak için var.
export default function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
