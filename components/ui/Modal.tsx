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
      <div className={`bg-card border border-border shadow-hover rounded-2xl w-full ${maxWidth} p-4 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto animate-modal-panel`}>
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            {Icon && <Icon className="w-4 h-4 text-teal" />}
            <h3 className="text-sm font-bold text-primary">{title}</h3>
          </div>
          <button onClick={onClose} className="text-secondary hover:text-primary p-2 -m-1 rounded-full hover:bg-background">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
