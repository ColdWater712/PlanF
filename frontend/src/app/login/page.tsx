"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { apiFetch, ApiError, setToken } from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      router.replace("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal masuk.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await apiFetch<{ token: string }>("/auth/demo", {
        method: "POST",
      });
      setToken(res.token);
      router.replace("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Akun demo belum tersedia.");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary font-display font-extrabold text-lg">
            P
          </div>
          <span className="font-display font-bold text-xl tracking-tight">PlanF</span>
        </div>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid lg:grid-cols-2 gap-8 items-center">
          {/* Left Value Prop */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-primary-subtle px-3.5 py-1.5 text-xs font-semibold text-ink-deep">
              <span>Perencana Keuangan Berbasis Jatuh Tempo</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Tahu persis berapa yang aman dipakai hari ini.
            </h1>
            <p className="text-ink-secondary text-base leading-relaxed">
              PlanF menghitung otomatis batas belanja harian dan mingguan dari jadwal
              pemasukan serta tanggal jatuh tempo setiap cicilan dan tagihan Anda.
            </p>
            <ul className="space-y-3 text-sm text-ink-secondary">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-positive shrink-0 mt-0.5" />
                <span>Proyeksi arus kas kronologis per tanggal pemasukan &amp; tagihan</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-positive shrink-0 mt-0.5" />
                <span>Simulasi dampak belanja sebelum memutuskan transaksi besar</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-positive shrink-0 mt-0.5" />
                <span>Pencatatan dompet, kategori budget, kewajiban, dan target tabungan</span>
              </li>
            </ul>
          </div>

          {/* Right Form Card */}
          <div className="pf-card p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="font-display text-xl font-bold">Masuk ke PlanF</h2>
              <p className="text-sm text-ink-muted mt-1">
                Lanjutkan perencanaan keuangan Anda atau coba langsung dengan akun demo.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-negative-bg px-4 py-3 text-sm text-negative font-medium">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleDemo}
              disabled={demoLoading}
              className="w-full pf-btn-primary rounded-full h-11 px-5 inline-flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>{demoLoading ? "Membuka Akun Demo..." : "Coba Langsung dengan Akun Demo"}</span>
            </button>

            <div className="relative flex items-center">
              <div className="flex-1 border-t border-border-subtle" />
              <span className="px-3 text-xs text-ink-muted">atau masuk dengan email</span>
              <div className="flex-1 border-t border-border-subtle" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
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
                  Kata Sandi
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pf-input h-11 px-3.5 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-full bg-ink text-canvas font-semibold text-sm inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
              >
                <span>{loading ? "Memproses..." : "Masuk"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <p className="text-center text-sm text-ink-muted">
              Belum punya akun?{" "}
              <Link href="/register" className="font-semibold text-ink underline underline-offset-4">
                Daftar sekarang
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
