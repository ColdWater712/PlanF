"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { apiFetch, ApiError, setToken } from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });
      setToken(res.token);
      router.replace("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mendaftar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 max-w-6xl w-full mx-auto">
        <Link href="/login" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary font-display font-extrabold text-lg">
            P
          </div>
          <span className="font-display font-bold text-xl tracking-tight">PlanF</span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="pf-card w-full max-w-md p-6 sm:p-8 space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold">Buat Akun PlanF</h1>
            <p className="text-sm text-ink-muted mt-1">
              Rekening dan kategori awal akan dibuat otomatis agar Anda bisa langsung mencatat.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-negative-bg px-4 py-3 text-sm text-negative font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="name">
                Nama Lengkap
              </label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Budi Santoso"
                className="w-full pf-input h-11 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full pf-input h-11 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="password">
                Kata Sandi (min. 8 karakter)
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pf-input h-11 px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="password_confirm">
                Konfirmasi Kata Sandi
              </label>
              <input
                id="password_confirm"
                type="password"
                required
                minLength={8}
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                placeholder="••••••••"
                className="w-full pf-input h-11 px-3.5 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full pf-btn-primary h-11 rounded-full text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? "Mendaftarkan..." : "Daftar & Mulai"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-center text-sm text-ink-muted">
            Sudah punya akun?{" "}
            <Link href="/login" className="font-semibold text-ink underline underline-offset-4">
              Masuk di sini
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
