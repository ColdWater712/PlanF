"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiError } from "@/lib/api";
import {
  formatDateID,
  formatIDR,
  formatShortDateID,
  formatShortIDR,
  formatWeekdayDateID,
  FREQUENCY_LABELS,
  getLocalDateISO,
} from "@/lib/format";
import { Account, AutoBudgetReport, IncomeSchedule, User } from "@/lib/types";

interface SimulationResult {
  can_afford_on_time: boolean;
  keeps_safety_buffer: boolean;
  baseline_daily_limit: number;
  simulated_daily_limit: number;
  projected_min_balance: number;
  deficit_amount: number;
}

export default function AutoBudgetPage() {
  const [horizon, setHorizon] = useState<number>(30);
  const [report, setReport] = useState<AutoBudgetReport | null>(null);
  const [schedules, setSchedules] = useState<IncomeSchedule[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // What-if simulator state
  const [simName, setSimName] = useState("Beli Sepatu / Gadget");
  const [simAmount, setSimAmount] = useState("1500000");
  const [simDate, setSimDate] = useState("");
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [simLoading, setSimLoading] = useState(false);

  // Add income schedule modal/form state
  const [showAddIncome, setShowAddIncome] = useState(false);
  const [incName, setIncName] = useState("");
  const [incAmount, setIncAmount] = useState("");
  const [incDate, setIncDate] = useState("");
  const [incFreq, setIncFreq] = useState<"monthly" | "biweekly" | "weekly" | "once">("monthly");
  const [incAccountId, setIncAccountId] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);

  // Settings state
  const [savingsPct, setSavingsPct] = useState("20");
  const [bufferAmt, setBufferAmt] = useState("1000000");
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const localToday = getLocalDateISO();
      const [abRes, incRes, accRes, meRes] = await Promise.all([
        apiFetch<AutoBudgetReport>(`/auto-budget?horizon_days=${horizon}&today=${localToday}`),
        apiFetch<{ data: IncomeSchedule[] }>("/income-schedules"),
        apiFetch<{ data: Account[] }>("/accounts"),
        apiFetch<{ user: User }>("/auth/me"),
      ]);
      setReport(abRes);
      setSchedules(incRes.data);
      setAccounts(accRes.data);
      setUser(meRes.user);
      setSavingsPct(String(meRes.user.monthly_savings_target_pct ?? 20));
      setBufferAmt(String(meRes.user.safety_buffer_amount ?? 500000));
    } finally {
      setLoading(false);
    }
  }, [horizon]);

  useEffect(() => {
    const today = getLocalDateISO();
    setSimDate((prev) => prev || today);
    setIncDate((prev) => prev || today);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simAmount || Number(simAmount) <= 0) return;
    setSimLoading(true);
    try {
      const res = await apiFetch<SimulationResult>("/auto-budget/simulate", {
        method: "POST",
        body: JSON.stringify({
          name: simName || "Rencana Belanja",
          amount: Number(simAmount),
          date: simDate,
          horizon_days: horizon,
        }),
      });
      setSimResult(res);
    } finally {
      setSimLoading(false);
    }
  };

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    try {
      await apiFetch("/income-schedules", {
        method: "POST",
        body: JSON.stringify({
          name: incName,
          amount: Number(incAmount),
          expected_date: incDate,
          frequency: incFreq,
          account_id: incAccountId ? Number(incAccountId) : null,
          is_active: true,
        }),
      });
      setIncName("");
      setIncAmount("");
      setShowAddIncome(false);
      await loadAll();
    } catch (err) {
      setFormErr(err instanceof ApiError ? err.message : "Gagal menyimpan jadwal pemasukan.");
    }
  };

  const handleDeleteIncome = async (id: number) => {
    await apiFetch(`/income-schedules/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiFetch("/auth/settings", {
        method: "PUT",
        body: JSON.stringify({
          monthly_savings_target_pct: Number(savingsPct),
          safety_buffer_amount: Number(bufferAmt),
        }),
      });
      await loadAll();
    } finally {
      setSavingSettings(false);
    }
  };

  const chartData =
    report?.timeline.map((t) => ({
      label: `${formatDateID(t.date).slice(0, 6)}`,
      name: t.name,
      balance: t.balance_after,
      amount: t.amount,
    })) ?? [];

  return (
    <AppShell
      title="Automatic Budgeting"
      subtitle="Hitung batas aman belanja otomatis berdasarkan tanggal pemasukan & deadline kewajiban"
      action={
        <div className="inline-flex rounded-full border border-border-subtle bg-surface p-0.5 sm:p-1 text-xs font-semibold">
          {[14, 30, 60, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setHorizon(d)}
              className={`rounded-full px-2.5 sm:px-3 py-1 sm:py-1.5 transition-colors cursor-pointer ${
                horizon === d
                  ? "bg-primary text-on-primary"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {d}h
            </button>
          ))}
        </div>
      }
    >
      {loading && !report ? (
        <div className="space-y-4">
          <div className="pf-card h-40 animate-pulse bg-surface-subtle" />
          <div className="pf-card h-72 animate-pulse bg-surface-subtle" />
        </div>
      ) : (
        report && (
          <div className="space-y-6">
            {/* Hero Safe-to-Spend Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="rounded-2xl bg-primary text-on-primary p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider opacity-80">
                    Batas Aman Belanja Harian
                  </span>
                  <ShieldCheck className="h-5 w-5 opacity-80" />
                </div>
                <div className="my-4">
                  <p className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums">
                    {formatIDR(report.summary.safe_to_spend_daily)}
                  </p>
                  <p className="text-xs font-semibold opacity-80 mt-1">
                    per hari selama {report.horizon_days} hari ke depan
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-black/10 text-xs">
                  <div>
                    <p className="opacity-70">Aman / Minggu</p>
                    <p className="font-bold text-sm tabular-nums">
                      {formatIDR(report.summary.safe_to_spend_weekly)}
                    </p>
                  </div>
                  <div>
                    <p className="opacity-70">Total Dana Bebas</p>
                    <p className="font-bold text-sm tabular-nums">
                      {formatIDR(report.summary.safe_to_spend_total)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottleneck Analysis */}
              <div className="pf-card p-6 lg:col-span-2 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                      Analisis Titik Kritis (Bottleneck)
                    </span>
                    <h2 className="font-display text-lg font-bold mt-1">
                      {report.bottleneck
                        ? `${report.bottleneck.name} — ${formatDateID(report.bottleneck.due_date)}`
                        : "Tidak ada kewajiban mendesak dalam periode ini"}
                    </h2>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      report.status === "deficit"
                        ? "bg-negative-bg text-negative"
                        : report.status === "tight"
                        ? "bg-warning-bg text-warning"
                        : "bg-positive-bg text-positive"
                    }`}
                  >
                    {report.status === "deficit"
                      ? "Defisit"
                      : report.status === "tight"
                      ? "Ketat"
                      : "Aman"}
                  </span>
                </div>

                {report.bottleneck && (
                  <p className="text-sm text-ink-secondary my-3 leading-relaxed">
                    Kewajiban sebesar{" "}
                    <strong className="text-ink tabular-nums">
                      {formatIDR(report.bottleneck.amount)}
                    </strong>{" "}
                    jatuh tempo dalam{" "}
                    <strong className="text-ink">
                      {report.bottleneck.days_until_due} hari
                    </strong>
                    . Setelah membayar semua tagihan hingga tanggal tersebut (dan menyisakan
                    dana penyangga {formatIDR(report.summary.safety_buffer)}), maksimal belanja
                    non-tagihan sebelum tanggal itu adalah{" "}
                    <strong className="text-ink tabular-nums">
                      {formatIDR(report.bottleneck.max_spend_until_due)}
                    </strong>{" "}
                    ({formatIDR(report.bottleneck.daily_limit_until_due)}/hari).
                  </p>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border-subtle text-xs">
                  <div>
                    <p className="text-ink-muted">Saldo Cair</p>
                    <p className="font-bold text-sm tabular-nums mt-0.5">
                      {formatIDR(report.summary.current_liquid_balance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Masuk ({horizon}h)</p>
                    <p className="font-bold text-sm text-positive tabular-nums mt-0.5">
                      +{formatIDR(report.summary.expected_income_in_horizon)}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Kewajiban ({horizon}h)</p>
                    <p className="font-bold text-sm text-negative tabular-nums mt-0.5">
                      -{formatIDR(report.summary.total_upcoming_liabilities)}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Saldo Terendah</p>
                    <p
                      className={`font-bold text-sm tabular-nums mt-0.5 ${
                        report.summary.min_projected_balance < 0
                          ? "text-negative"
                          : "text-ink"
                      }`}
                    >
                      {formatIDR(report.summary.min_projected_balance)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Weekly End-of-Week Target Balance Planner */}
            {report.weekly_plan && report.weekly_plan.length > 0 && (
              <div className="pf-card overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold">
                      Target Saldo Tiap Akhir Minggu
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Total kebutuhan dana (tagihan minggu ini + jatuh tempo minggu depan) agar seluruh kewajiban aman terbayar tepat waktu
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-ink-deep bg-primary-subtle rounded-full px-3 py-1 self-start sm:self-auto shrink-0">
                    {report.weekly_plan.length} Minggu ke Depan
                  </span>
                </div>

                <div className="divide-y divide-border-subtle">
                  {report.weekly_plan.map((wk) => (
                    <div
                      key={wk.week_number}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface-subtle/40 transition-colors"
                    >
                      {/* Week Label & Bills */}
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center rounded-lg bg-surface-subtle px-2.5 py-1 text-xs font-bold text-ink">
                            Minggu {wk.week_number}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-ink tabular-nums">
                            {formatShortDateID(wk.week_start)} – {formatWeekdayDateID(wk.week_end)}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              wk.status === "shortfall"
                                ? "bg-negative-bg text-negative"
                                : wk.status === "tight"
                                ? "bg-warning-bg text-warning"
                                : "bg-positive-bg text-positive"
                            }`}
                          >
                            {wk.status === "shortfall"
                              ? `Kurang ${formatIDR(wk.shortfall)}`
                              : wk.status === "tight"
                              ? "Cukup (Ketat)"
                              : `Aman (+${formatShortIDR(wk.surplus)})`}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-secondary">
                          <span className="tabular-nums">
                            Bayar minggu ini:{" "}
                            <strong className="text-ink">
                              {formatIDR(wk.due_this_week_total)}
                            </strong>
                          </span>
                          <span className="tabular-nums">
                            Jatuh tempo minggu depan:{" "}
                            <strong className="text-ink">
                              {formatIDR(wk.due_next_week_total)}
                            </strong>
                          </span>
                        </div>

                        {wk.due_this_week_items.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {wk.due_this_week_items.map((item, i) => (
                              <span
                                key={`${wk.week_number}-bill-${i}`}
                                className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-[11px] text-ink-secondary tabular-nums"
                              >
                                <span className="font-medium text-ink">
                                  {item.name}
                                  {item.cycle_label ? ` (${item.cycle_label})` : ""}
                                </span>
                                <span>· {formatShortDateID(item.due_date)}</span>
                                <span>· {formatShortIDR(item.amount)}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Target Balance vs Projected Balance */}
                      <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 sm:gap-6 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-border-subtle">
                        <div className="sm:text-right">
                          <p className="text-[11px] uppercase font-semibold text-ink-muted">
                            Harus Punya (Min.)
                          </p>
                          <p className="font-display text-lg sm:text-xl font-extrabold text-ink tabular-nums">
                            {formatIDR(wk.required_balance_end_of_week)}
                          </p>
                          <p className="text-[11px] text-ink-muted tabular-nums">
                            Minggu ini + Minggu depan
                            {report.summary.safety_buffer > 0
                              ? ` · +Buffer: ${formatShortIDR(wk.required_with_buffer)}`
                              : ""}
                          </p>
                        </div>

                        <div className="sm:text-right sm:border-l sm:border-border-subtle sm:pl-6">
                          <p className="text-[11px] uppercase font-semibold text-ink-muted">
                            Proyeksi Saldo Anda
                          </p>
                          <p
                            className={`font-display text-base sm:text-lg font-bold tabular-nums ${
                              wk.status === "shortfall"
                                ? "text-negative"
                                : "text-positive"
                            }`}
                          >
                            {formatIDR(wk.projected_balance_end_of_week)}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            setelah bayar minggu ini
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Cashflow Projection Chart + What-If Simulator */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="pf-card p-6 lg:col-span-2">
                <div className="mb-4">
                  <h2 className="font-display text-base font-bold">
                    Proyeksi Saldo Cair ({horizon} Hari ke Depan)
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Simulasi naik-turunnya saldo saat pemasukan masuk dan tagihan dibayar tepat waktu
                  </p>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="pfBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#1b8a3b" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#1b8a3b" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--pf-border)"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "var(--pf-ink-muted)" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v) => formatShortIDR(v)}
                        tick={{ fontSize: 11, fill: "var(--pf-ink-muted)" }}
                        axisLine={false}
                        tickLine={false}
                        width={76}
                      />
                      <Tooltip
                        formatter={(val) => [formatIDR(Number(val)), "Proyeksi Saldo"]}
                        contentStyle={{
                          backgroundColor: "var(--pf-surface)",
                          borderColor: "var(--pf-border)",
                          borderRadius: "12px",
                          fontSize: "12px",
                        }}
                      />
                      <ReferenceLine
                        y={report.summary.safety_buffer}
                        stroke="#b86700"
                        strokeDasharray="4 4"
                      />
                      <ReferenceLine y={0} stroke="#c8282f" />
                      <Area
                        type="stepAfter"
                        dataKey="balance"
                        stroke="#1b8a3b"
                        strokeWidth={2.5}
                        fill="url(#pfBalanceGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* What-If Purchase Simulator */}
              <div className="pf-card p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Sparkles className="h-4 w-4 text-ink-deep" />
                    <h2 className="font-display text-base font-bold">
                      Simulasi Belanja (What-If)
                    </h2>
                  </div>
                  <p className="text-xs text-ink-muted mb-4">
                    Cek dulu: jika Anda membeli sesuatu, apakah semua tagihan tetap terbayar tepat waktu?
                  </p>

                  <form onSubmit={handleSimulate} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-ink-secondary mb-1">
                        Rencana Pengeluaran
                      </label>
                      <input
                        type="text"
                        value={simName}
                        onChange={(e) => setSimName(e.target.value)}
                        className="w-full pf-input h-10 px-3 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1">
                          Nominal (Rp)
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={simAmount}
                          onChange={(e) => setSimAmount(e.target.value)}
                          className="w-full pf-input h-10 px-3 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-ink-secondary mb-1">
                          Tanggal
                        </label>
                        <input
                          type="date"
                          value={simDate}
                          onChange={(e) => setSimDate(e.target.value)}
                          className="w-full pf-input h-10 px-3 text-sm"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={simLoading}
                      className="w-full pf-btn-primary h-10 rounded-full text-sm cursor-pointer disabled:opacity-60"
                    >
                      {simLoading ? "Menghitung..." : "Cek Dampak ke Tagihan"}
                    </button>
                  </form>
                </div>

                {simResult && (
                  <div
                    className={`mt-4 rounded-xl p-3.5 text-xs space-y-1.5 ${
                      !simResult.can_afford_on_time
                        ? "bg-negative-bg text-negative"
                        : !simResult.keeps_safety_buffer
                        ? "bg-warning-bg text-warning"
                        : "bg-positive-bg text-positive"
                    }`}
                  >
                    <p className="font-bold flex items-center gap-1.5">
                      {simResult.can_afford_on_time ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                      )}
                      {!simResult.can_afford_on_time
                        ? `Berisiko telat bayar! Defisit ${formatIDR(simResult.deficit_amount)}`
                        : !simResult.keeps_safety_buffer
                        ? "Tagihan tetap terbayar, tapi memakan dana penyangga."
                        : "Aman! Semua kewajiban tetap lunas tepat waktu."}
                    </p>
                    <p className="text-ink-secondary tabular-nums">
                      Batas harian berubah:{" "}
                      <strong>{formatIDR(simResult.baseline_daily_limit)}</strong> →{" "}
                      <strong>{formatIDR(simResult.simulated_daily_limit)}</strong>
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Chronological Cashflow Timeline (Mobile Cards + Desktop Table) */}
            <div className="pf-card overflow-hidden">
              <div className="p-4 sm:p-6 border-b border-border-subtle">
                <h2 className="font-display text-base font-bold">
                  Linimasa Arus Kas &amp; Deadline{" "}
                  {report.horizon_start && report.horizon_end
                    ? `(${formatShortDateID(report.horizon_start)} – ${formatDateID(report.horizon_end)})`
                    : `(${horizon} Hari)`}
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Urutan tanggal pemasukan yang masuk dan kewajiban yang harus dibayar beserta proyeksi saldo
                </p>
              </div>

              {/* Mobile Timeline Cards (< 768px) */}
              <div className="md:hidden divide-y divide-border-subtle">
                {report.timeline.map((ev, idx) => (
                  <div
                    key={`m-${ev.type}-${ev.date}-${idx}`}
                    className="p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {ev.type === "income" && (
                            <ArrowDownLeft className="h-4 w-4 text-positive shrink-0" />
                          )}
                          {ev.type === "liability" && (
                            <ArrowUpRight className="h-4 w-4 text-negative shrink-0" />
                          )}
                          <p className="text-sm font-semibold text-ink">{ev.name}</p>
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                          {formatDateID(ev.date)}
                          {ev.days_from_today > 0 ? ` (+${ev.days_from_today} hari)` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          ev.status === "deficit"
                            ? "bg-negative-bg text-negative"
                            : ev.status === "tight"
                            ? "bg-warning-bg text-warning"
                            : "bg-positive-bg text-positive"
                        }`}
                      >
                        {ev.status === "deficit"
                          ? "Defisit"
                          : ev.status === "tight"
                          ? "Ketat"
                          : "Aman"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span
                        className={`font-semibold tabular-nums ${
                          ev.type === "start"
                            ? "text-ink-muted"
                            : ev.amount >= 0
                            ? "text-positive"
                            : "text-negative"
                        }`}
                      >
                        {ev.type === "start"
                          ? "Saldo awal"
                          : `${ev.amount >= 0 ? "+" : ""}${formatIDR(ev.amount)}`}
                      </span>
                      <span className="text-ink-secondary tabular-nums">
                        Saldo: <strong className="text-ink">{formatIDR(ev.balance_after)}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= 768px) */}
              <div
                className="hidden md:block overflow-x-auto"
                role="region"
                aria-label="Tabel linimasa arus kas"
                tabIndex={0}
              >
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-subtle text-xs uppercase text-ink-muted">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Tanggal</th>
                      <th className="px-6 py-3 font-semibold">Keterangan</th>
                      <th className="px-6 py-3 font-semibold text-right">Nominal</th>
                      <th className="px-6 py-3 font-semibold text-right">Proyeksi Saldo</th>
                      <th className="px-6 py-3 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {report.timeline.map((ev, idx) => (
                      <tr key={`${ev.type}-${ev.date}-${idx}`} className="hover:bg-surface-subtle/50">
                        <td className="px-6 py-3.5 whitespace-nowrap text-xs font-medium text-ink-secondary tabular-nums">
                          {formatDateID(ev.date)}
                          {ev.days_from_today > 0 && (
                            <span className="ml-1.5 text-ink-muted">
                              (+{ev.days_from_today}h)
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-2">
                            {ev.type === "income" && (
                              <ArrowDownLeft className="h-4 w-4 text-positive shrink-0" />
                            )}
                            {ev.type === "liability" && (
                              <ArrowUpRight className="h-4 w-4 text-negative shrink-0" />
                            )}
                            <span className="font-medium text-ink">{ev.name}</span>
                            {ev.is_overdue && (
                              <span className="rounded-full bg-negative-bg px-2 py-0.5 text-[10px] font-bold text-negative">
                                Overdue
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className={`px-6 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                            ev.type === "start"
                              ? "text-ink-muted"
                              : ev.amount >= 0
                              ? "text-positive"
                              : "text-negative"
                          }`}
                        >
                          {ev.type === "start"
                            ? "—"
                            : `${ev.amount >= 0 ? "+" : ""}${formatIDR(ev.amount)}`}
                        </td>
                        <td className="px-6 py-3.5 text-right font-bold tabular-nums whitespace-nowrap">
                          {formatIDR(ev.balance_after)}
                        </td>
                        <td className="px-6 py-3.5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              ev.status === "deficit"
                                ? "bg-negative-bg text-negative"
                                : ev.status === "tight"
                                ? "bg-warning-bg text-warning"
                                : "bg-positive-bg text-positive"
                            }`}
                          >
                            {ev.status === "deficit"
                              ? "Defisit"
                              : ev.status === "tight"
                              ? "Ketat"
                              : "Aman"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Income Schedules & Auto-Budget Settings */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Scheduled Incomes */}
              <div className="pf-card p-6 lg:col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-display text-base font-bold">
                      Jadwal Pemasukan Rutin &amp; Ekspektasi
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Digunakan mesin Auto-Budgeting untuk memproyeksikan kapan dana masuk
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddIncome((v) => !v)}
                    className="pf-btn-primary h-9 px-3.5 rounded-full text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Jadwal</span>
                  </button>
                </div>

                {showAddIncome && (
                  <form
                    onSubmit={handleAddIncome}
                    className="mb-5 rounded-xl border border-border-subtle bg-surface-subtle/50 p-4 space-y-3"
                  >
                    {formErr && (
                      <p className="text-xs text-negative font-medium">{formErr}</p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Nama pemasukan (mis. Gaji Bulanan)"
                        value={incName}
                        onChange={(e) => setIncName(e.target.value)}
                        className="pf-input h-10 px-3 text-sm"
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        placeholder="Nominal (Rp)"
                        value={incAmount}
                        onChange={(e) => setIncAmount(e.target.value)}
                        className="pf-input h-10 px-3 text-sm tabular-nums"
                      />
                      <input
                        type="date"
                        required
                        value={incDate}
                        onChange={(e) => setIncDate(e.target.value)}
                        className="pf-input h-10 px-3 text-sm"
                      />
                      <select
                        value={incFreq}
                        onChange={(e) =>
                          setIncFreq(e.target.value as "monthly" | "biweekly" | "weekly" | "once")
                        }
                        className="pf-input h-10 px-3 text-sm"
                      >
                        <option value="monthly">Bulanan</option>
                        <option value="biweekly">2 Mingguan</option>
                        <option value="weekly">Mingguan</option>
                        <option value="once">Sekali saja</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <select
                        value={incAccountId}
                        onChange={(e) => setIncAccountId(e.target.value)}
                        className="pf-input h-10 px-3 text-sm flex-1"
                      >
                        <option value="">Akun tujuan (opsional)</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="pf-btn-primary h-10 px-5 rounded-full text-xs cursor-pointer"
                      >
                        Simpan
                      </button>
                    </div>
                  </form>
                )}

                {schedules.length === 0 ? (
                  <p className="text-sm text-ink-muted py-6 text-center">
                    Belum ada jadwal pemasukan. Tambahkan jadwal gaji atau pemasukan rutin Anda.
                  </p>
                ) : (
                  <div className="divide-y divide-border-subtle">
                    {schedules.map((s) => (
                      <div
                        key={s.id}
                        className="py-3.5 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-ink">{s.name}</p>
                          <p className="text-xs text-ink-muted flex items-center gap-1.5 mt-0.5">
                            <Calendar className="h-3.5 w-3.5" />
                            <span>
                              Berikutnya {formatDateID(s.expected_date)} ·{" "}
                              {FREQUENCY_LABELS[s.frequency] || s.frequency}
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-positive tabular-nums">
                            +{formatIDR(s.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteIncome(s.id)}
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-negative hover:bg-negative-bg cursor-pointer"
                            title="Hapus jadwal"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Auto-Budget Settings */}
              <div className="pf-card p-6">
                <div className="flex items-center gap-2 mb-1">
                  <SlidersHorizontal className="h-4 w-4 text-ink-deep" />
                  <h2 className="font-display text-base font-bold">
                    Parameter Auto-Budget
                  </h2>
                </div>
                <p className="text-xs text-ink-muted mb-4">
                  Atur target tabungan dan saldo minimum aman di rekening cair Anda.
                </p>

                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Target Tabungan dari Pemasukan (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      step={1}
                      value={savingsPct}
                      onChange={(e) => setSavingsPct(e.target.value)}
                      className="w-full pf-input h-10 px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                      Dana Penyangga Minimum (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={bufferAmt}
                      onChange={(e) => setBufferAmt(e.target.value)}
                      className="w-full pf-input h-10 px-3 text-sm tabular-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full h-10 rounded-full bg-ink text-canvas font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
                  >
                    {savingSettings ? "Menyimpan..." : "Terapkan & Hitung Ulang"}
                  </button>
                </form>

                {user && (
                  <div className="mt-5 pt-4 border-t border-border-subtle space-y-2">
                    <p className="text-xs font-semibold text-ink-muted uppercase">
                      Ringkasan Alokasi Otomatis
                    </p>
                    {report.allocations.map((a) => (
                      <div
                        key={a.label}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="flex items-center gap-2 text-ink-secondary">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: a.color }}
                          />
                          {a.label}
                        </span>
                        <span className="font-semibold tabular-nums text-ink">
                          {formatIDR(a.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}
    </AppShell>
  );
}
