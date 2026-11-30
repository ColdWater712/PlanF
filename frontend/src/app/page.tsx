"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import {
  formatDateID,
  formatDueBadge,
  formatIDR,
  formatShortIDR,
  getLocalDateISO,
} from "@/lib/format";
import { DashboardData } from "@/lib/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const localToday = getLocalDateISO();
    apiFetch<DashboardData>(`/dashboard?today=${localToday}`)
      .then(setData)
      .catch((err) => setError(err.message || "Gagal memuat ringkasan."))
      .finally(() => setLoading(false));
  }, []);

  const ab = data?.auto_budget;

  return (
    <AppShell
      title="Ringkasan Keuangan"
      subtitle={data ? `Periode ${data.monthly_summary.month_label}` : "Memuat data..."}
      action={
        <Link
          href="/transactions?new=1"
          className="pf-btn-primary rounded-full h-10 px-4 inline-flex items-center gap-2 text-sm"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Catat Transaksi</span>
        </Link>
      }
    >
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="pf-card h-32 animate-pulse bg-surface-subtle" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-negative-bg p-5 text-negative text-sm font-medium">
          {error}
        </div>
      )}

      {data && ab && (
        <div className="space-y-6">
          {/* Auto-Budget Bottleneck Banner */}
          <div
            className={`rounded-2xl border p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
              ab.status === "deficit"
                ? "bg-negative-bg border-negative/30"
                : ab.status === "tight"
                ? "bg-warning-bg border-warning/30"
                : "bg-primary-subtle border-primary/40"
            }`}
          >
            <div className="flex items-start gap-3.5">
              {ab.status === "deficit" ? (
                <AlertTriangle className="h-5 w-5 text-negative shrink-0 mt-0.5" />
              ) : ab.status === "tight" ? (
                <AlertTriangle className="h-5 w-5 text-warning shrink-0 mt-0.5" />
              ) : (
                <ShieldCheck className="h-5 w-5 text-ink-deep shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-display font-bold text-sm sm:text-base text-ink">
                  {ab.status === "deficit"
                    ? `Peringatan Defisit: Kekurangan ${formatIDR(ab.summary.deficit_amount)} untuk bayar tepat waktu`
                    : ab.status === "tight"
                    ? "Arus Kas Ketat — Perhatikan batas belanja harian Anda"
                    : "Arus Kas Sehat — Semua kewajiban 30 hari ke depan tercover tepat waktu"}
                </p>
                <p className="text-xs sm:text-sm text-ink-secondary mt-0.5">
                  {ab.bottleneck ? (
                    <>
                      Titik paling kritis:{" "}
                      <strong className="text-ink">{ab.bottleneck.name}</strong> (
                      {formatIDR(ab.bottleneck.amount)}, jatuh tempo{" "}
                      {formatDateID(ab.bottleneck.due_date)}). Batas aman belanja{" "}
                      <strong className="text-ink tabular-nums">
                        {formatIDR(ab.summary.safe_to_spend_daily)}/hari
                      </strong>{" "}
                      agar semua kewajiban lunas tanpa telat.
                    </>
                  ) : (
                    <>
                      Belum ada kewajiban aktif dalam 30 hari ke depan. Batas aman belanja{" "}
                      <strong className="text-ink tabular-nums">
                        {formatIDR(ab.summary.safe_to_spend_daily)}/hari
                      </strong>
                      .
                    </>
                  )}
                </p>
              </div>
            </div>
            <Link
              href="/auto-budget"
              className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-surface px-4 py-2 text-xs sm:text-sm font-semibold text-ink border border-border-subtle hover:bg-surface-subtle transition-colors"
            >
              <span>Buka Auto-Budgeting</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Highlighted Safe-to-Spend Daily */}
            <div className="rounded-2xl bg-primary text-on-primary p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
                  Aman Dipakai / Hari
                </span>
                <CheckCircle2 className="h-4 w-4 opacity-80" />
              </div>
              <div className="mt-4">
                <p className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums">
                  {formatIDR(ab.summary.safe_to_spend_daily)}
                </p>
                <p className="text-xs font-medium opacity-80 mt-1 tabular-nums">
                  Mingguan: {formatIDR(ab.summary.safe_to_spend_weekly)}
                </p>
              </div>
            </div>

            {/* Liquid Balance */}
            <div className="pf-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Saldo Cair Aktif
                </span>
                <Wallet className="h-4 w-4 text-ink-muted" />
              </div>
              <div className="mt-4">
                <p className="font-display text-2xl font-bold tabular-nums text-ink">
                  {formatIDR(ab.summary.current_liquid_balance)}
                </p>
                <p className="text-xs text-ink-muted mt-1 tabular-nums">
                  Total Kekayaan: {formatIDR(ab.summary.total_net_worth)}
                </p>
              </div>
            </div>

            {/* Upcoming Liabilities */}
            <div className="pf-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Kewajiban 30 Hari
                </span>
                <CalendarClock className="h-4 w-4 text-negative" />
              </div>
              <div className="mt-4">
                <p className="font-display text-2xl font-bold tabular-nums text-negative">
                  {formatIDR(ab.summary.total_upcoming_liabilities)}
                </p>
                <p className="text-xs text-ink-muted mt-1 tabular-nums">
                  Masuk terjadwal: {formatIDR(ab.summary.expected_income_in_horizon)}
                </p>
              </div>
            </div>

            {/* Monthly Cashflow */}
            <div className="pf-card p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Arus Kas Bulan Ini
                </span>
                <span className="text-xs font-semibold text-positive tabular-nums">
                  Tabungan {data.monthly_summary.savings_rate_pct}%
                </span>
              </div>
              <div className="mt-4 space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted flex items-center gap-1">
                    <ArrowDownLeft className="h-3.5 w-3.5 text-positive" /> Masuk
                  </span>
                  <span className="font-semibold text-positive tabular-nums">
                    {formatIDR(data.monthly_summary.income)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted flex items-center gap-1">
                    <ArrowUpRight className="h-3.5 w-3.5 text-negative" /> Keluar
                  </span>
                  <span className="font-semibold text-negative tabular-nums">
                    {formatIDR(data.monthly_summary.expense)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Liability Windows Strip: 7 Hari, 14 Hari, 30 Hari */}
          {data.liability_windows && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Link
                href="/liabilities"
                className="pf-card p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-warning/60 transition-colors"
              >
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-warning">
                    Kewajiban ≤ 7 Hari
                  </span>
                  <p className="font-display text-xl sm:text-2xl font-bold tabular-nums text-ink mt-1">
                    {formatIDR(data.liability_windows.days_7.total)}
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {data.liability_windows.days_7.count} tagihan jatuh tempo segera
                  </p>
                </div>
                <CalendarClock className="h-5 w-5 text-warning shrink-0" />
              </Link>

              <Link
                href="/liabilities"
                className="pf-card p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-ink-muted/60 transition-colors"
              >
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    Kewajiban ≤ 14 Hari
                  </span>
                  <p className="font-display text-xl sm:text-2xl font-bold tabular-nums text-ink mt-1">
                    {formatIDR(data.liability_windows.days_14.total)}
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {data.liability_windows.days_14.count} tagihan dalam 2 minggu
                  </p>
                </div>
                <CalendarClock className="h-5 w-5 text-ink-secondary shrink-0" />
              </Link>

              <Link
                href="/liabilities"
                className="pf-card p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-negative/60 transition-colors"
              >
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-negative">
                    Kewajiban 30 Hari (1 Bulan)
                  </span>
                  <p className="font-display text-xl sm:text-2xl font-bold tabular-nums text-negative mt-1">
                    {formatIDR(data.liability_windows.days_30.total)}
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {data.liability_windows.days_30.count} tagihan dalam 1 bulan
                  </p>
                </div>
                <CalendarClock className="h-5 w-5 text-negative shrink-0" />
              </Link>
            </div>
          )}

          {/* Charts & Category Budgets */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 6 Month Trend */}
            <div className="pf-card p-4 sm:p-6 lg:col-span-2">
              <div className="flex items-center justify-between mb-4 sm:mb-5">
                <div>
                  <h2 className="font-display text-base font-bold">
                    Tren Pemasukan vs Pengeluaran
                  </h2>
                  <p className="text-xs text-ink-muted">6 bulan terakhir</p>
                </div>
              </div>
              <div className="h-52 sm:h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.trend} barGap={6}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--pf-border)"
                    />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 12, fill: "var(--pf-ink-muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatShortIDR(v)}
                      tick={{ fontSize: 11, fill: "var(--pf-ink-muted)" }}
                      axisLine={false}
                      tickLine={false}
                      width={72}
                    />
                    <Tooltip
                      formatter={(value) => formatIDR(Number(value))}
                      contentStyle={{
                        backgroundColor: "var(--pf-surface)",
                        borderColor: "var(--pf-border)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="income"
                      name="Pemasukan"
                      fill="#1b8a3b"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="expense"
                      name="Pengeluaran"
                      fill="#c8282f"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category Budget Progress */}
            <div className="pf-card p-6 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-bold">
                    Budget per Kategori
                  </h2>
                  <p className="text-xs text-ink-muted">Realisasi bulan ini</p>
                </div>
                <Link
                  href="/transactions"
                  className="text-xs font-semibold text-ink-deep hover:underline"
                >
                  Detail
                </Link>
              </div>
              <div className="space-y-4 flex-1">
                {data.category_breakdown.slice(0, 5).map((cat) => {
                  const pct = cat.usage_pct ?? 0;
                  const over = cat.limit !== null && cat.spent > cat.limit;
                  return (
                    <div key={cat.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-ink">{cat.name}</span>
                        <span className="tabular-nums text-ink-secondary">
                          <strong className={over ? "text-negative" : "text-ink"}>
                            {formatIDR(cat.spent)}
                          </strong>
                          {cat.limit ? ` / ${formatShortIDR(cat.limit)}` : ""}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-surface-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, pct)}%`,
                            backgroundColor: over ? "var(--pf-negative)" : cat.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Upcoming Liabilities & Recent Transactions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Upcoming Liabilities */}
            <div className="pf-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-bold">
                    Kewajiban &amp; Jatuh Tempo Terdekat
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Tagihan dan cicilan yang harus dibayar
                  </p>
                </div>
                <Link
                  href="/liabilities"
                  className="text-xs font-semibold text-ink-deep hover:underline"
                >
                  Kelola semua
                </Link>
              </div>

              {data.upcoming_liabilities.length === 0 ? (
                <p className="text-sm text-ink-muted py-6 text-center">
                  Tidak ada kewajiban belum lunas.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle">
                  {data.upcoming_liabilities.map((item) => {
                    const badge = formatDueBadge(item.days_until_due, item.status);
                    return (
                      <div
                        key={item.id}
                        className="py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">
                            {item.name}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-ink-muted">
                              Jatuh tempo {formatDateID(item.due_date)}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                badge.tone === "negative"
                                  ? "bg-negative-bg text-negative"
                                  : badge.tone === "warning"
                                  ? "bg-warning-bg text-warning"
                                  : "bg-surface-subtle text-ink-secondary"
                              }`}
                            >
                              {badge.label}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold tabular-nums text-ink">
                            {formatIDR(item.remaining_amount)}
                          </p>
                          {item.paid_amount > 0 && (
                            <p className="text-[11px] text-ink-muted tabular-nums">
                              Terbayar {formatShortIDR(item.paid_amount)}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Transactions */}
            <div className="pf-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-bold">
                    Transaksi Terbaru
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Pemasukan &amp; pengeluaran terakhir
                  </p>
                </div>
                <Link
                  href="/transactions"
                  className="text-xs font-semibold text-ink-deep hover:underline"
                >
                  Lihat semua
                </Link>
              </div>

              {data.recent_transactions.length === 0 ? (
                <p className="text-sm text-ink-muted py-6 text-center">
                  Belum ada transaksi tercatat.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle">
                  {data.recent_transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">
                          {tx.description}
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {formatDateID(tx.transaction_date)} ·{" "}
                          {tx.category?.name || "Umum"} · {tx.account?.name}
                        </p>
                      </div>
                      <p
                        className={`text-sm font-bold tabular-nums shrink-0 ${
                          tx.type === "income" ? "text-positive" : "text-ink"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatIDR(tx.amount)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
