"use client";

import { useEffect, useState } from "react";

interface ToastProps {
  message: string;
  className?: string;
}

// Toast metni boşa dönünce ({toast && (...)} deseninde olduğu gibi) eleman
// DOM'dan aniden kalkıyordu — çıkış geçişi oynayamıyordu. Burada mesaj
// kaybolduktan sonra bir süre daha "display" olarak tutulup, önce opacity/
// translate ile görünmez kılınıyor, ancak ondan sonra DOM'dan kaldırılıyor.
export default function Toast({ message, className = "" }: ToastProps) {
  const [display, setDisplay] = useState(message);
  const [visible, setVisible] = useState(!!message);

  useEffect(() => {
    if (message) {
      setDisplay(message);
      setVisible(true);
      return;
    }
    setVisible(false);
    const t = setTimeout(() => setDisplay(""), 200);
    return () => clearTimeout(t);
  }, [message]);

  if (!display) return null;

  return (
    <div
      className={`fixed bottom-4 right-4 bg-primary text-white text-sm px-5 py-2.5 rounded-full shadow-hover z-50 transition-all duration-200 ease-in ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
      } ${className}`}
    >
      {display}
    </div>
  );
}
