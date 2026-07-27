"use client";

import { useCallback, useState } from "react";
import { AlertTriangle } from "lucide-react";
import Modal from "@/components/ui/Modal";

interface ConfirmState {
  message: string;
  resolve: (value: boolean) => void;
}

// Native window.confirm() tasarım sistemi dışında, stillenemeyen bir tarayıcı
// diyaloğu açıyordu (animasyonsuz, kimlikle uyumsuz). Bu hook aynı senkron
// kullanım hissini (await confirm(...)) korurken, gösterimi uygulamanın kendi
// Modal bileşenine devrediyor.
export function useConfirm() {
  const [state, setState] = useState<ConfirmState | null>(null);

  const confirm = useCallback((message: string) => {
    return new Promise<boolean>((resolve) => {
      setState({ message, resolve });
    });
  }, []);

  function respond(value: boolean) {
    state?.resolve(value);
    setState(null);
  }

  const ConfirmDialog = (
    <Modal open={state !== null} onClose={() => respond(false)} title="Onay Gerekli" icon={AlertTriangle} maxWidth="max-w-sm">
      <p className="text-sm text-slate-700">{state?.message}</p>
      <div className="flex justify-end gap-2 pt-1">
        <button
          onClick={() => respond(false)}
          className="px-3 py-1.5 border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium"
        >
          Vazgeç
        </button>
        <button
          onClick={() => respond(true)}
          className="px-3 py-1.5 bg-red-600 text-white hover:bg-red-700 text-xs font-medium"
        >
          Onayla
        </button>
      </div>
    </Modal>
  );

  return { confirm, ConfirmDialog };
}
