"use client";

import { X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: LucideIcon;
  maxWidth?: string;
  children: React.ReactNode;
}

export default function Modal({ open, onClose, title, icon: Icon, maxWidth = "max-w-lg", children }: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50 p-2 sm:p-4 animate-modal-overlay"
      style={{ background: "rgba(15, 23, 42, 0.4)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`bg-white border-2 border-slate-900 w-full ${maxWidth} p-3 sm:p-5 space-y-4 max-h-[90vh] overflow-y-auto animate-modal-panel`}>
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            {Icon && <Icon className="w-4 h-4 text-slate-900" />}
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">{title}</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-900 p-2 -m-1">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
