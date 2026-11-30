"use client";

import { useCallback, useEffect, useState } from "react";
import { PiggyBank, Plus, Trash2, Wallet, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch } from "@/lib/api";
import { ACCOUNT_TYPE_LABELS, formatDateID, formatIDR } from "@/lib/format";
import { Account, SavingsGoal } from "@/lib/types";

export default function GoalsAndAccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accSummary, setAccSummary] = useState({
    total_net_worth: 0,
    liquid_balance: 0,
    investment_balance: 0,
  });
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);

  // Add account modal
  const [showAccModal, setShowAccModal] = useState(false);
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<Account["type"]>("bank");
  const [accBalance, setAccBalance] = useState("");

  // Add goal modal
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("0");
  const [goalDeadline, setGoalDeadline] = useState("");

  // Contribute modal
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [contribAmount, setContribAmount] = useState("");
  const [contribAccountId, setContribAccountId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, gRes] = await Promise.all([
        apiFetch<{
          data: Account[];
          summary: {
            total_net_worth: number;
            liquid_balance: number;
            investment_balance: number;
          };
        }>("/accounts"),
        apiFetch<{ data: SavingsGoal[] }>("/savings-goals"),
      ]);
      setAccounts(aRes.data);
      setAccSummary(aRes.summary);
      setGoals(gRes.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/accounts", {
      method: "POST",
      body: JSON.stringify({
        name: accName,
        type: accType,
        balance: Number(accBalance || 0),
        is_liquid: accType !== "investment",
      }),
    });
    setAccName("");
    setAccBalance("");
    setShowAccModal(false);
    await loadData();
  };

  const handleDeleteAccount = async (id: number) => {
    await apiFetch(`/accounts/${id}`, { method: "DELETE" });
    await loadData();
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/savings-goals", {
      method: "POST",
      body: JSON.stringify({
        name: goalName,
        target_amount: Number(goalTarget),
        current_amount: Number(goalCurrent || 0),
        deadline: goalDeadline || null,
      }),
    });
    setGoalName("");
    setGoalTarget("");
    setGoalCurrent("0");
    setGoalDeadline("");
    setShowGoalModal(false);
    await loadData();
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    await apiFetch(`/savings-goals/${contribGoal.id}/contribute`, {
      method: "POST",
      body: JSON.stringify({
        amount: Number(contribAmount),
        account_id: contribAccountId ? Number(contribAccountId) : null,
      }),
    });
    setContribGoal(null);
    setContribAmount("");
    await loadData();
  };

  const handleDeleteGoal = async (id: number) => {
    await apiFetch(`/savings-goals/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <AppShell
      title="Dompet & Target Tabungan"
      subtitle="Pantau total kekayaan bersih (Net Worth), rekening cair, dan progres target finansial"
    >
      {loading ? (
        <div className="pf-card p-10 text-center text-sm text-ink-muted">
          Memuat data dompet &amp; target...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Net Worth Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-primary text-on-primary p-5">
              <p className="text-xs font-bold uppercase tracking-wider opacity-80">
                Total Kekayaan Bersih
              </p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums mt-2">
                {formatIDR(accSummary.total_net_worth)}
              </p>
            </div>
            <div className="pf-card p-5">
              <p className="text-xs font-semibold uppercase text-ink-muted">
                Dana Cair (Bank, E-Wallet, Tunai)
              </p>
              <p className="font-display text-2xl font-bold tabular-nums mt-2">
                {formatIDR(accSummary.liquid_balance)}
              </p>
            </div>
            <div className="pf-card p-5">
              <p className="text-xs font-semibold uppercase text-ink-muted">
                Aset Investasi
              </p>
              <p className="font-display text-2xl font-bold text-positive tabular-nums mt-2">
                {formatIDR(accSummary.investment_balance)}
              </p>
            </div>
          </div>

          {/* Accounts Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-ink-deep" />
                <h2 className="font-display text-lg font-bold">Dompet &amp; Rekening</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAccModal(true)}
                className="pf-btn-primary h-9 px-4 rounded-full text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Akun</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="pf-card p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                        {ACCOUNT_TYPE_LABELS[acc.type] || acc.type}
                      </span>
                      <h3 className="font-display font-bold text-base mt-0.5">
                        {acc.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAccount(acc.id)}
                      className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-negative hover:bg-negative-bg cursor-pointer"
                      title="Hapus akun"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div>
                    <p className="font-display text-xl font-bold tabular-nums">
                      {formatIDR(acc.balance)}
                    </p>
                    <p className="text-[11px] text-ink-muted mt-1">
                      {acc.is_liquid
                        ? "Masuk hitungan Auto-Budget"
                        : "Investasi (tidak dipakai belanja harian)"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Savings Goals Section */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PiggyBank className="h-5 w-5 text-ink-deep" />
                <h2 className="font-display text-lg font-bold">Target Tabungan</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGoalModal(true)}
                className="pf-btn-primary h-9 px-4 rounded-full text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Buat Target</span>
              </button>
            </div>

            {goals.length === 0 ? (
              <div className="pf-card p-8 text-center text-sm text-ink-muted">
                Belum ada target tabungan. Buat target dana darurat atau impian Anda.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {goals.map((g) => (
                  <div
                    key={g.id}
                    className="pf-card p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-base">{g.name}</h3>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {g.deadline
                            ? `Target: ${formatDateID(g.deadline)}`
                            : "Tanpa tenggat waktu"}
                        </p>
                      </div>
                      <span className="rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-bold text-ink-deep tabular-nums">
                        {g.progress_pct}%
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between text-xs tabular-nums">
                        <span className="font-bold text-ink text-sm">
                          {formatIDR(g.current_amount)}
                        </span>
                        <span className="text-ink-muted">
                          dari {formatIDR(g.target_amount)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full bg-positive transition-all"
                          style={{ width: `${g.progress_pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-border-subtle">
                      <button
                        type="button"
                        onClick={() => handleDeleteGoal(g.id)}
                        className="text-xs text-ink-muted hover:text-negative inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setContribGoal(g);
                          setContribAmount("500000");
                        }}
                        className="h-8 px-3.5 rounded-full bg-ink text-canvas text-xs font-semibold hover:opacity-90 cursor-pointer"
                      >
                        + Tambah Dana
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Add Account Modal */}
      {showAccModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50">
          <div className="pf-card w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 sm:p-6 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Tambah Dompet / Rekening</h2>
              <button
                type="button"
                onClick={() => setShowAccModal(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddAccount} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Nama Akun
                </label>
                <input
                  type="text"
                  required
                  placeholder="Mis. Bank Mandiri, OVO, Bibit"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Jenis
                  </label>
                  <select
                    value={accType}
                    onChange={(e) => setAccType(e.target.value as Account["type"])}
                    className="w-full pf-input h-10 px-3 text-sm"
                  >
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">E-Wallet</option>
                    <option value="cash">Tunai</option>
                    <option value="investment">Investasi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Saldo Awal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    value={accBalance}
                    onChange={(e) => setAccBalance(e.target.value)}
                    className="w-full pf-input h-10 px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full pf-btn-primary h-10 rounded-full text-sm cursor-pointer"
              >
                Simpan Akun
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Goal Modal */}
      {showGoalModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50">
          <div className="pf-card w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 sm:p-6 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Buat Target Tabungan</h2>
              <button
                type="button"
                onClick={() => setShowGoalModal(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddGoal} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Nama Target
                </label>
                <input
                  type="text"
                  required
                  placeholder="Mis. Dana Darurat, Laptop Baru"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Target (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    className="w-full pf-input h-10 px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Terkumpul (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={goalCurrent}
                    onChange={(e) => setGoalCurrent(e.target.value)}
                    className="w-full pf-input h-10 px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Target Tanggal (opsional)
                </label>
                <input
                  type="date"
                  value={goalDeadline}
                  onChange={(e) => setGoalDeadline(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full pf-btn-primary h-10 rounded-full text-sm cursor-pointer"
              >
                Simpan Target
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Contribute Modal */}
      {contribGoal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50">
          <div className="pf-card w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 sm:p-6 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold">Tambah Dana Tabungan</h2>
                <p className="text-xs text-ink-muted">{contribGoal.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setContribGoal(null)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleContribute} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={contribAmount}
                  onChange={(e) => setContribAmount(e.target.value)}
                  className="w-full pf-input h-11 px-3.5 text-base font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Potong dari Rekening (opsional)
                </label>
                <select
                  value={contribAccountId}
                  onChange={(e) => setContribAccountId(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                >
                  <option value="">Jangan potong saldo rekening</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatIDR(a.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full pf-btn-primary h-10 rounded-full text-sm cursor-pointer"
              >
                Tambahkan ke Target
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
