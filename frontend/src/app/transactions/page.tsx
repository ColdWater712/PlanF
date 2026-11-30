"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateID, formatIDR } from "@/lib/format";
import { Account, Category, Transaction } from "@/lib/types";

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [totals, setTotals] = useState({ income: 0, expense: 0, net: 0 });
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterType, setFilterType] = useState<string>("");
  const [filterMonth, setFilterMonth] = useState<string>("");
  const [search, setSearch] = useState("");

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [txType, setTxType] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [txDate, setTxDate] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterType) params.set("type", filterType);
      if (filterMonth) params.set("month", filterMonth);
      if (search.trim()) params.set("search", search.trim());

      const [txRes, accRes, catRes] = await Promise.all([
        apiFetch<{ data: Transaction[]; totals: { income: number; expense: number; net: number } }>(
          `/transactions?${params.toString()}`
        ),
        apiFetch<{ data: Account[] }>("/accounts"),
        apiFetch<{ data: Category[] }>("/categories"),
      ]);
      setTransactions(txRes.data);
      setTotals(txRes.totals);
      setAccounts(accRes.data);
      setCategories(catRes.data);
      if (!accountId && accRes.data.length > 0) {
        setAccountId(String(accRes.data[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [filterType, filterMonth, search, accountId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setTxDate((prev) => prev || new Date().toISOString().slice(0, 10));
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("new") === "1") setShowModal(true);
    }
  }, []);

  const filteredCategories = categories.filter((c) => c.type === txType);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/transactions", {
        method: "POST",
        body: JSON.stringify({
          type: txType,
          amount: Number(amount),
          account_id: Number(accountId),
          category_id: categoryId ? Number(categoryId) : null,
          transaction_date: txDate,
          description,
          notes: notes || null,
        }),
      });
      setAmount("");
      setDescription("");
      setNotes("");
      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan transaksi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/transactions/${id}`, { method: "DELETE" });
    await loadData();
  };

  const handleExportCSV = () => {
    const header = ["Tanggal", "Tipe", "Deskripsi", "Kategori", "Akun", "Nominal"];
    const rows = transactions.map((t) => [
      t.transaction_date,
      t.type === "income" ? "Pemasukan" : "Pengeluaran",
      `"${(t.description || "").replace(/"/g, '""')}"`,
      t.category?.name || "Umum",
      t.account?.name || "-",
      t.type === "income" ? t.amount : -t.amount,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `planf-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Pemasukan & Pengeluaran"
      subtitle="Catat arus kas harian Anda — saldo rekening diperbarui otomatis"
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-10 px-3.5 rounded-full border border-border-subtle bg-surface text-xs font-semibold text-ink hover:bg-surface-subtle inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="pf-btn-primary h-10 px-3.5 sm:px-4 rounded-full text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Catat Transaksi</span>
            <span className="sm:hidden">Catat</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Totals Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="pf-card p-5">
            <p className="text-xs font-semibold uppercase text-ink-muted">
              Total Pemasukan
            </p>
            <p className="font-display text-2xl font-bold text-positive tabular-nums mt-1">
              +{formatIDR(totals.income)}
            </p>
          </div>
          <div className="pf-card p-5">
            <p className="text-xs font-semibold uppercase text-ink-muted">
              Total Pengeluaran
            </p>
            <p className="font-display text-2xl font-bold text-negative tabular-nums mt-1">
              -{formatIDR(totals.expense)}
            </p>
          </div>
          <div className="pf-card p-5">
            <p className="text-xs font-semibold uppercase text-ink-muted">
              Selisih Bersih (Net)
            </p>
            <p
              className={`font-display text-2xl font-bold tabular-nums mt-1 ${
                totals.net >= 0 ? "text-ink" : "text-negative"
              }`}
            >
              {totals.net >= 0 ? "+" : ""}
              {formatIDR(totals.net)}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="pf-card p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { val: "", label: "Semua" },
              { val: "income", label: "Pemasukan" },
              { val: "expense", label: "Pengeluaran" },
            ].map((tab) => (
              <button
                key={tab.val}
                type="button"
                onClick={() => setFilterType(tab.val)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  filterType === tab.val
                    ? "bg-ink text-canvas"
                    : "bg-surface-subtle text-ink-secondary hover:text-ink"
                }`}
              >
                {tab.label}
              </button>
            ))}
            <input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="pf-input h-9 px-3 text-xs"
            />
          </div>

          <div className="relative sm:w-64">
            <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari deskripsi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pf-input h-9 pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        {/* Transactions List (Mobile Cards + Desktop Table) */}
        <div className="pf-card overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-sm text-ink-muted">
              Memuat transaksi...
            </div>
          ) : transactions.length === 0 ? (
            <div className="p-10 text-center text-sm text-ink-muted">
              Belum ada transaksi sesuai filter ini.
            </div>
          ) : (
            <>
              {/* Mobile Card View (< 640px) */}
              <div className="sm:hidden divide-y divide-border-subtle">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-4 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`h-9 w-9 rounded-full inline-flex items-center justify-center shrink-0 mt-0.5 ${
                          tx.type === "income"
                            ? "bg-positive-bg text-positive"
                            : "bg-negative-bg text-negative"
                        }`}
                      >
                        {tx.type === "income" ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">
                          {tx.description}
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5">
                          {tx.category?.name || "Umum"} · {tx.account?.name || "-"}
                        </p>
                        <p className="text-[11px] text-ink-muted mt-0.5 tabular-nums">
                          {formatDateID(tx.transaction_date)}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <p
                        className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                          tx.type === "income" ? "text-positive" : "text-ink"
                        }`}
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatIDR(tx.amount)}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleDelete(tx.id)}
                        className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-negative hover:bg-negative-bg cursor-pointer"
                        aria-label={`Hapus transaksi ${tx.description}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tablet/Laptop Table View (>= 640px) */}
              <div
                className="hidden sm:block overflow-x-auto"
                role="region"
                aria-label="Tabel transaksi"
                tabIndex={0}
              >
                <table className="w-full text-left text-sm">
                  <thead className="bg-surface-subtle text-xs uppercase text-ink-muted">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Tanggal</th>
                      <th className="px-6 py-3 font-semibold">Deskripsi</th>
                      <th className="px-6 py-3 font-semibold">Kategori</th>
                      <th className="px-6 py-3 font-semibold">Akun</th>
                      <th className="px-6 py-3 font-semibold text-right">Nominal</th>
                      <th className="px-6 py-3 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-surface-subtle/50">
                        <td className="px-6 py-3.5 whitespace-nowrap text-xs text-ink-secondary tabular-nums">
                          {formatDateID(tx.transaction_date)}
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`h-7 w-7 rounded-full inline-flex items-center justify-center shrink-0 ${
                                tx.type === "income"
                                  ? "bg-positive-bg text-positive"
                                  : "bg-negative-bg text-negative"
                              }`}
                            >
                              {tx.type === "income" ? (
                                <ArrowDownLeft className="h-3.5 w-3.5" />
                              ) : (
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <div>
                              <p className="font-medium text-ink">{tx.description}</p>
                              {tx.notes && (
                                <p className="text-xs text-ink-muted">{tx.notes}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-ink-secondary">
                          {tx.category?.name || "Umum"}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-ink-secondary">
                          {tx.account?.name || "-"}
                        </td>
                        <td
                          className={`px-6 py-3.5 text-right font-bold tabular-nums whitespace-nowrap ${
                            tx.type === "income" ? "text-positive" : "text-ink"
                          }`}
                        >
                          {tx.type === "income" ? "+" : "-"}
                          {formatIDR(tx.amount)}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDelete(tx.id)}
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-negative hover:bg-negative-bg cursor-pointer"
                            title="Hapus transaksi"
                            aria-label={`Hapus transaksi ${tx.description}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Add Transaction Modal (Bottom Sheet on Mobile, Centered on Desktop) */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50">
          <div className="pf-card w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 sm:p-6 pb-safe space-y-5 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Catat Transaksi Baru</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-negative-bg px-3.5 py-2.5 text-xs text-negative font-medium">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface-subtle p-1">
              <button
                type="button"
                onClick={() => {
                  setTxType("expense");
                  setCategoryId("");
                }}
                className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  txType === "expense"
                    ? "bg-surface text-negative shadow-xs"
                    : "text-ink-secondary"
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType("income");
                  setCategoryId("");
                }}
                className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  txType === "income"
                    ? "bg-surface text-positive shadow-xs"
                    : "text-ink-secondary"
                }`}
              >
                Pemasukan
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="150000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pf-input h-11 px-3.5 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Deskripsi
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    txType === "income" ? "Mis. Bonus Proyek" : "Mis. Makan Siang"
                  }
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Dompet / Rekening
                  </label>
                  <select
                    required
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full pf-input h-10 px-3 text-sm"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Kategori
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full pf-input h-10 px-3 text-sm"
                  >
                    <option value="">Pilih kategori</option>
                    {filteredCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan tambahan..."
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full pf-btn-primary h-11 rounded-full text-sm cursor-pointer disabled:opacity-60"
              >
                {submitting ? "Menyimpan..." : "Simpan Transaksi"}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
