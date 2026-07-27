"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import Toast from "@/components/ui/Toast";
import { createClient } from "@/lib/supabase/client";

export default function OgrenciAyarlarPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      alert("Şifre en az 6 karakter olmalı.");
      return;
    }
    if (password !== confirm) {
      alert("Şifreler eşleşmiyor.");
      return;
    }
    setSaving(true);
    try {
      // Supabase Auth, oturum açmış bir kullanıcının kendi şifresini
      // değiştirmesine servis-role gerekmeden izin verir.
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      setPassword("");
      setConfirm("");
      showToast("Şifren güncellendi ✓");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Şifre güncellenemedi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Ayarlar</h1>
        <p className="text-xs text-slate-500 mt-0.5">Hesap şifreni buradan değiştirebilirsin.</p>
      </div>

      <div className="bg-white border border-slate-200 p-4 max-w-md space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          Şifre Değiştir
        </h2>
        <form onSubmit={submit} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-700 font-medium mb-1">Yeni Şifre *</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-medium mb-1">Yeni Şifre (Tekrar) *</label>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={6}
              className="w-full bg-white border border-slate-300 p-2 focus:outline-none focus:border-slate-900"
            />
          </div>
          <div className="pt-2 flex justify-end border-t border-slate-100">
            <button type="submit" disabled={saving} className="px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 font-medium disabled:opacity-50">
              {saving ? "Kaydediliyor..." : "Şifreyi Güncelle"}
            </button>
          </div>
        </form>
      </div>

      <Toast message={toast} />
    </>
  );
}
