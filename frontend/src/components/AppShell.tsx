"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Calculator,
  CalendarClock,
  Fingerprint,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Trash2,
  X,
} from "lucide-react";
import { apiFetch, ApiError, clearToken, getToken } from "@/lib/api";
import { checkPasskeySupport, registerPasskeyOnDevice } from "@/lib/passkey";
import { User } from "@/lib/types";
import { ThemeToggle } from "./ThemeToggle";

interface SavedPasskey {
  id: number;
  name: string;
  last_used_at: string | null;
  created_at: string;
}

const NAV_ITEMS = [
  { href: "/", label: "Ringkasan", shortLabel: "Beranda", icon: LayoutDashboard },
  { href: "/auto-budget", label: "Auto-Budgeting", shortLabel: "Budget", icon: Calculator },
  { href: "/transactions", label: "Transaksi", shortLabel: "Transaksi", icon: ArrowLeftRight },
  { href: "/liabilities", label: "Kewajiban", shortLabel: "Tagihan", icon: CalendarClock },
  { href: "/goals", label: "Dompet & Target", shortLabel: "Dompet", icon: PiggyBank },
];

export function AppShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Passkey modal state
  const [showPasskeyModal, setShowPasskeyModal] = useState(false);
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [passkeys, setPasskeys] = useState<SavedPasskey[]>([]);
  const [passkeyMsg, setPasskeyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [passkeyBusy, setPasskeyBusy] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    apiFetch<{ user: User }>("/auth/me")
      .then((res) => setUser(res.user))
      .catch((err) => {
        // Only log out on actual 401 Unauthorized — NOT on Render cold-start/network hiccups!
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          router.replace("/login");
        }
      });

    checkPasskeySupport().then((c) => setPasskeySupported(c.supported));
  }, [router]);

  const openPasskeyModal = async () => {
    setMobileOpen(false);
    setPasskeyMsg(null);
    setShowPasskeyModal(true);
    try {
      const res = await apiFetch<{ data: SavedPasskey[] }>("/auth/passkeys");
      setPasskeys(res.data);
    } catch {
      // ignore
    }
  };

  const handleRegisterPasskey = async () => {
    setPasskeyBusy(true);
    setPasskeyMsg(null);
    try {
      const res = await registerPasskeyOnDevice();
      setPasskeyMsg({ ok: res.ok, text: res.message });
      if (res.ok) {
        const list = await apiFetch<{ data: SavedPasskey[] }>("/auth/passkeys");
        setPasskeys(list.data);
      }
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleDeletePasskey = async (id: number) => {
    await apiFetch(`/auth/passkeys/${id}`, { method: "DELETE" });
    setPasskeys((prev) => prev.filter((p) => p.id !== id));
  };

  const handleLogout = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore
    } finally {
      clearToken();
      router.replace("/login");
    }
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border-subtle bg-surface">
        <div className="flex h-16 items-center gap-2.5 px-6 border-b border-border-subtle">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-on-primary font-display font-extrabold text-lg">
            P
          </div>
          <div>
            <span className="font-display font-bold text-lg tracking-tight text-ink">
              PlanF
            </span>
            <p className="text-[11px] text-ink-muted leading-none">
              Smart Financial Planner
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary-subtle text-ink-deep font-semibold"
                    : "text-ink-secondary hover:bg-surface-subtle hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border-subtle p-4 space-y-2.5">
          {passkeySupported && (
            <button
              type="button"
              onClick={openPasskeyModal}
              className="w-full flex items-center gap-2.5 rounded-xl bg-surface-subtle px-3 py-2 text-xs font-semibold text-ink hover:bg-primary-subtle hover:text-ink-deep transition-colors cursor-pointer"
            >
              <Fingerprint className="h-4 w-4 shrink-0" />
              <span>Sidik Jari / Passkey</span>
            </button>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {user?.name || "Memuat..."}
              </p>
              <p className="truncate text-xs text-ink-muted">
                {user?.email || ""}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-subtle hover:text-negative transition-colors cursor-pointer"
              title="Keluar"
              aria-label="Keluar"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer (Account & Full Menu) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-surface border-r border-border-subtle flex flex-col z-10">
            <div className="flex h-14 items-center justify-between px-5 border-b border-border-subtle">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-on-primary font-display font-extrabold">
                  P
                </div>
                <span className="font-display font-bold text-lg">PlanF</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="h-10 w-10 inline-flex items-center justify-center rounded-xl hover:bg-surface-subtle"
                aria-label="Tutup menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium ${
                      active
                        ? "bg-primary-subtle text-ink-deep font-semibold"
                        : "text-ink-secondary hover:bg-surface-subtle"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {passkeySupported && (
                <button
                  type="button"
                  onClick={openPasskeyModal}
                  className="w-full mt-2 flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium text-ink-secondary hover:bg-surface-subtle"
                >
                  <Fingerprint className="h-4 w-4" />
                  <span>Sidik Jari / Passkey</span>
                </button>
              )}
            </nav>
            <div className="border-t border-border-subtle p-4 pb-safe flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user?.name}</p>
                <p className="truncate text-xs text-ink-muted">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 px-3 items-center gap-1.5 rounded-xl text-xs font-semibold text-negative bg-negative-bg shrink-0"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-border-subtle bg-surface/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 sm:gap-4 px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle hover:bg-surface-subtle"
                aria-label="Buka menu akun dan navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-xl font-bold tracking-tight text-ink truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="hidden sm:block text-xs text-ink-muted truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {action}
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border-subtle bg-surface/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors ${
                  active
                    ? "text-ink-deep font-semibold"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-primary-subtle" : ""
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="truncate max-w-full px-0.5 leading-none">
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Passkey / Fingerprint Management Modal */}
      {showPasskeyModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50">
          <div className="pf-card w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 sm:p-6 pb-safe space-y-5 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Fingerprint className="h-5 w-5 text-ink-deep" />
                <h2 className="font-display text-lg font-bold">
                  Login Sidik Jari / Passkey
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPasskeyModal(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-ink-secondary leading-relaxed">
              Daftarkan sidik jari Android, Face ID, atau Windows Hello laptop Anda
              agar bisa masuk ke PlanF tanpa mengetik password.
            </p>

            {passkeyMsg && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                  passkeyMsg.ok
                    ? "bg-positive-bg text-positive"
                    : "bg-negative-bg text-negative"
                }`}
              >
                {passkeyMsg.text}
              </div>
            )}

            <button
              type="button"
              onClick={handleRegisterPasskey}
              disabled={passkeyBusy}
              className="w-full pf-btn-primary h-11 rounded-full text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Fingerprint className="h-4 w-4" />
              <span>
                {passkeyBusy
                  ? "Menunggu verifikasi perangkat..."
                  : "Daftarkan Sidik Jari Perangkat Ini"}
              </span>
            </button>

            <div className="space-y-2 pt-2 border-t border-border-subtle">
              <p className="text-xs font-semibold uppercase text-ink-muted">
                Perangkat Terdaftar ({passkeys.length})
              </p>
              {passkeys.length === 0 ? (
                <p className="text-xs text-ink-muted py-2">
                  Belum ada perangkat passkey terdaftar.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle">
                  {passkeys.map((pk) => (
                    <div
                      key={pk.id}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">
                          {pk.name}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          Terdaftar{" "}
                          {new Date(pk.created_at).toLocaleDateString("id-ID")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePasskey(pk.id)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-negative hover:bg-negative-bg cursor-pointer"
                        aria-label={`Hapus passkey ${pk.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
