"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Calculator,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  X,
} from "lucide-react";
import { apiFetch, clearToken, getToken } from "@/lib/api";
import { User } from "@/lib/types";
import { ThemeToggle } from "./ThemeToggle";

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

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    apiFetch<{ user: User }>("/auth/me")
      .then((res) => setUser(res.user))
      .catch(() => {
        clearToken();
        router.replace("/login");
      });
  }, [router]);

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

        <div className="border-t border-border-subtle p-4">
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

      {/* Mobile Bottom Navigation Bar (Android/Mobile Thumb-Friendly) */}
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
    </div>
  );
}
