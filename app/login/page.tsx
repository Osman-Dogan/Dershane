"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Lock, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });

    if (!authError && data.user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .is("deleted_at", null)
        .single();
      if (profile) {
        router.replace(profile.role === "super_admin" ? "/admin" : "/panel");
        router.refresh();
        return;
      }

      // Personel profili yoksa öğrenci hesabı olabilir (bkz. supabase/migrations/0016) —
      // bu kontrol olmadan öğrenci girişi başarıyla doğrulanıyor ama burada hiç
      // tanınmadığı için aşağıdaki "e-posta veya şifre hatalı" hatasına düşüyordu.
      const { data: student } = await supabase
        .from("students")
        .select("id")
        .eq("auth_user_id", data.user.id)
        .is("deleted_at", null)
        .single();
      if (student) {
        router.replace("/ogrenci-panel");
        router.refresh();
        return;
      }
    }

    setSubmitting(false);
    setError("E-posta veya şifre hatalı.");
    setErrorKey((k) => k + 1);
  }

  const inputCls =
    "w-full bg-white border border-slate-300 p-2.5 pl-9 text-sm focus:outline-none focus:border-slate-900";

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-sm bg-white border-2 border-slate-900 p-6 space-y-5">
        <div className="text-center space-y-1">
          <div className="w-10 h-10 bg-slate-900 text-white flex items-center justify-center mx-auto">
            <GraduationCap className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold text-slate-900 uppercase tracking-wider">Dershane</h1>
          <p className="text-xs text-slate-500">Rehberlik & Takip Sistemine Giriş</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="E-posta"
              className={inputCls}
            />
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-2.5 top-3" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Şifre"
              className={inputCls}
            />
          </div>

          {error && (
            <p key={errorKey} className="text-xs text-red-700 bg-red-50 border border-red-200 p-2 animate-shake">{error}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>
      </div>
    </div>
  );
}
