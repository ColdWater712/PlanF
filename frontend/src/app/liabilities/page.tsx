"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiError } from "@/lib/api";
import {
  formatDateID,
  formatDueBadge,
  formatIDR,
  LIABILITY_CATEGORY_LABELS,
} from "@/lib/format";
import { Account, Liability } from "@/lib/types";

interface LiabilitySummary {
  total_unpaid_remaining: number;
  overdue_count: number;
  overdue_amount: number;
  due_within_7_days_count: number;
  due_within_7_days_amount: number;
  paid_count: number;
}

export default function LiabilitiesPage() {
  const [items, setItems] = useState<Liability[]>([]);
  const [summary, setSummary] = useState<LiabilitySummary | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("active");
  const [loading, setLoading] = useState(true);

  // Add / Edit modal
  const [showAdd, setShowAdd] = useState(false);
  const [editingItem, setEditingItem] = useState<Liability | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Liability["category"]>("bill");
  const [totalAmount, setTotalAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<Liability["priority"]>("high");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceInterval, setRecurrenceInterval] = useState<"none" | "monthly" | "yearly">("monthly");
  const [recurrenceTotal, setRecurrenceTotal] = useState("");
  const [recurrenceCurrent, setRecurrenceCurrent] = useState("1");
  const [notes, setNotes] = useState("");
  const [formErr, setFormErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Pay modal
  const [payTarget, setPayTarget] = useState<Liability | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payAccountId, setPayAccountId] = useState("");
  const [payDate, setPayDate] = useState("");
  const [paying, setPaying] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = statusFilter ? `?status=${statusFilter}` : "";
      const [lRes, aRes] = await Promise.all([
        apiFetch<{ data: Liability[]; summary: LiabilitySummary }>(`/liabilities${qs}`),
        apiFetch<{ data: Account[] }>("/accounts"),
      ]);
      setItems(lRes.data);
      setSummary(lRes.summary);
      setAccounts(aRes.data);
      if (!payAccountId && aRes.data.length > 0) {
        setPayAccountId(String(aRes.data[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, payAccountId]);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setDueDate((prev) => prev || today);
    setPayDate((prev) => prev || today);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAddModal = () => {
    setEditingItem(null);
    setName("");
    setCategory("bill");
    setTotalAmount("");
    setDueDate(new Date().toISOString().slice(0, 10));
    setPriority("high");
    setIsRecurring(false);
    setRecurrenceInterval("monthly");
    setRecurrenceTotal("");
    setRecurrenceCurrent("1");
    setNotes("");
    setFormErr(null);
    setShowAdd(true);
  };

  const openEditModal = (item: Liability) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setTotalAmount(String(item.total_amount));
    setDueDate(item.due_date);
    setPriority(item.priority);
    setIsRecurring(item.is_recurring);
    setRecurrenceInterval(
      item.recurrence_interval === "yearly" ? "yearly" : "monthly"
    );
    setRecurrenceTotal(item.recurrence_total ? String(item.recurrence_total) : "");
    setRecurrenceCurrent(String(item.recurrence_current ?? 1));
    setNotes(item.notes ?? "");
    setFormErr(null);
    setShowAdd(true);
  };

  const handleSaveLiability = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    setSaving(true);
    try {
      const payload = {
        name,
        category,
        total_amount: Number(totalAmount),
        due_date: dueDate,
        priority,
        is_recurring: isRecurring,
        recurrence_interval: isRecurring ? recurrenceInterval : "none",
        recurrence_total:
          isRecurring && recurrenceTotal ? Number(recurrenceTotal) : null,
        ...(editingItem
          ? { recurrence_current: isRecurring ? Math.max(1, Number(recurrenceCurrent || 1)) : 1 }
          : {}),
        notes: notes || null,
      };

      if (editingItem) {
        await apiFetch(`/liabilities/${editingItem.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/liabilities", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setShowAdd(false);
      setEditingItem(null);
      await loadData();
    } catch (err) {
      setFormErr(err instanceof ApiError ? err.message : "Gagal menyimpan kewajiban.");
    } finally {
      setSaving(false);
    }
  };

  const openPayModal = (item: Liability) => {
    setPayTarget(item);
    setPayAmount(String(item.remaining_amount));
    setPayDate(new Date().toISOString().slice(0, 10));
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setPaying(true);
    try {
      await apiFetch(`/liabilities/${payTarget.id}/pay`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(payAmount),
          account_id: Number(payAccountId),
          payment_date: payDate,
        }),
      });
      setPayTarget(null);
      await loadData();
    } finally {
      setPaying(false);
    }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/liabilities/${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <AppShell
      title="Kewajiban & Jatuh Tempo"
      subtitle="Kelola tagihan, cicilan, utang, dan langganan beserta deadline pembayarannya"
      action={
        <button
          type="button"
          onClick={openAddModal}
          className="pf-btn-primary h-10 px-3.5 sm:px-4 rounded-full text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Tambah Kewajiban</span>
          <span className="sm:hidden">Tambah</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Summary KPIs */}
        {summary && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="pf-card p-5">
              <p className="text-xs font-semibold uppercase text-ink-muted">
                Total Belum Lunas
              </p>
              <p className="font-display text-2xl font-bold text-ink tabular-nums mt-1">
                {formatIDR(summary.total_unpaid_remaining)}
              </p>
            </div>
            <div className="pf-card p-5">
              <p className="text-xs font-semibold uppercase text-ink-muted flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-warning" />
                Jatuh Tempo ≤ 7 Hari
              </p>
              <p className="font-display text-2xl font-bold text-warning tabular-nums mt-1">
                {formatIDR(summary.due_within_7_days_amount)}
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                {summary.due_within_7_days_count} tagihan mendesak
              </p>
            </div>
            <div className="pf-card p-5">
              <p className="text-xs font-semibold uppercase text-ink-muted flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-negative" />
                Terlambat (Overdue)
              </p>
              <p className="font-display text-2xl font-bold text-negative tabular-nums mt-1">
                {formatIDR(summary.overdue_amount)}
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                {summary.overdue_count} tagihan lewat tenggat
              </p>
            </div>
            <div className="pf-card p-5">
              <p className="text-xs font-semibold uppercase text-ink-muted flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-positive" />
                Sudah Lunas
              </p>
              <p className="font-display text-2xl font-bold text-positive tabular-nums mt-1">
                {summary.paid_count}
              </p>
              <p className="text-xs text-ink-muted mt-0.5">kewajiban terselesaikan</p>
            </div>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { val: "active", label: "Belum Lunas" },
            { val: "paid", label: "Lunas" },
            { val: "", label: "Semua" },
          ].map((tab) => (
            <button
              key={tab.val}
              type="button"
              onClick={() => setStatusFilter(tab.val)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.val
                  ? "bg-ink text-canvas"
                  : "bg-surface border border-border-subtle text-ink-secondary hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Liabilities List */}
        {loading ? (
          <div className="pf-card p-10 text-center text-sm text-ink-muted">
            Memuat daftar kewajiban...
          </div>
        ) : items.length === 0 ? (
          <div className="pf-card p-10 text-center text-sm text-ink-muted">
            Tidak ada kewajiban dalam kategori ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((item) => {
              const badge = formatDueBadge(item.days_until_due, item.status);
              const pct =
                item.total_amount > 0
                  ? Math.min(100, Math.round((item.paid_amount / item.total_amount) * 100))
                  : 0;

              return (
                <div
                  key={item.id}
                  className="pf-card p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display font-bold text-base text-ink">
                          {item.name}
                        </h3>
                        {item.is_recurring && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary tabular-nums"
                            title="Berulang otomatis"
                          >
                            <Repeat className="h-3 w-3" />
                            {item.recurrence_interval === "yearly" ? "Tahunan" : "Bulanan"}
                            {item.recurrence_total
                              ? ` (${item.recurrence_current ?? 1}/${item.recurrence_total})`
                              : ""}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted mt-1">
                        {LIABILITY_CATEGORY_LABELS[item.category] || item.category} ·
                        Jatuh tempo{" "}
                        <strong className="text-ink-secondary">
                          {formatDateID(item.due_date)}
                        </strong>
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        badge.tone === "positive"
                          ? "bg-positive-bg text-positive"
                          : badge.tone === "negative"
                          ? "bg-negative-bg text-negative"
                          : badge.tone === "warning"
                          ? "bg-warning-bg text-warning"
                          : "bg-surface-subtle text-ink-secondary"
                      }`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {/* Progress */}
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-xs text-ink-muted">Sisa tagihan</span>
                        <p className="font-display text-xl font-bold tabular-nums text-ink">
                          {formatIDR(item.remaining_amount)}
                        </p>
                      </div>
                      <div className="text-right text-xs text-ink-muted tabular-nums">
                        Terbayar {formatIDR(item.paid_amount)} / {formatIDR(item.total_amount)}
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-surface-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full bg-positive transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    {item.notes && (
                      <p className="text-xs text-ink-muted">{item.notes}</p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-border-subtle">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="text-xs font-medium text-ink-secondary hover:text-ink inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="text-xs text-ink-muted hover:text-negative inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>

                    {item.status !== "paid" && (
                      <button
                        type="button"
                        onClick={() => openPayModal(item)}
                        className="pf-btn-primary h-9 px-4 rounded-full text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>Catat Pembayaran</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Liability Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50">
          <div className="pf-card w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 sm:p-6 pb-safe space-y-5 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">
                {editingItem ? "Edit Kewajiban" : "Tambah Kewajiban Baru"}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  setEditingItem(null);
                }}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formErr && (
              <div className="rounded-xl bg-negative-bg px-3.5 py-2.5 text-xs text-negative font-medium">
                {formErr}
              </div>
            )}

            <form onSubmit={handleSaveLiability} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Nama Kewajiban / Tagihan
                </label>
                <input
                  type="text"
                  required
                  placeholder="Mis. Cicilan KPR, Sewa Kos, Tagihan Listrik"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Total Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="1500000"
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    className="w-full pf-input h-10 px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Tanggal Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full pf-input h-10 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Liability["category"])}
                    className="w-full pf-input h-10 px-3 text-sm"
                  >
                    <option value="bill">Tagihan Rutin</option>
                    <option value="installment">Cicilan</option>
                    <option value="debt">Utang / Kartu Kredit</option>
                    <option value="subscription">Langganan</option>
                    <option value="tax">Pajak</option>
                    <option value="other">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Prioritas
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Liability["priority"])}
                    className="w-full pf-input h-10 px-3 text-sm"
                  >
                    <option value="critical">Kritis</option>
                    <option value="high">Tinggi</option>
                    <option value="medium">Sedang</option>
                    <option value="low">Rendah</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-surface-subtle px-3.5 py-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isRecurring}
                      onChange={(e) => setIsRecurring(e.target.checked)}
                      className="h-4 w-4 rounded"
                    />
                    <span>Kewajiban berulang otomatis</span>
                  </label>
                  {isRecurring && (
                    <select
                      value={recurrenceInterval}
                      onChange={(e) =>
                        setRecurrenceInterval(e.target.value as "monthly" | "yearly")
                      }
                      className="pf-input h-9 px-2.5 text-xs"
                    >
                      <option value="monthly">Bulanan</option>
                      <option value="yearly">Tahunan</option>
                    </select>
                  )}
                </div>

                {isRecurring && (
                  <div className="pt-2.5 border-t border-border-subtle space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="recurrence-total"
                        className="text-xs font-medium text-ink-secondary"
                      >
                        Ulangi selama ({recurrenceInterval === "yearly" ? "tahun" : "bulan"})
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="recurrence-total"
                          type="number"
                          min={1}
                          max={360}
                          placeholder="∞"
                          value={recurrenceTotal}
                          onChange={(e) => setRecurrenceTotal(e.target.value)}
                          className="pf-input h-9 w-20 px-2.5 text-xs text-center tabular-nums"
                        />
                        <span className="text-xs text-ink-muted">
                          {recurrenceInterval === "yearly" ? "tahun" : "bulan"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(recurrenceInterval === "yearly"
                        ? [
                            { val: "", label: "Terus-menerus" },
                            { val: "2", label: "2 thn" },
                            { val: "3", label: "3 thn" },
                            { val: "5", label: "5 thn" },
                          ]
                        : [
                            { val: "", label: "Terus-menerus" },
                            { val: "3", label: "3 bln" },
                            { val: "6", label: "6 bln" },
                            { val: "12", label: "12 bln" },
                            { val: "24", label: "24 bln" },
                          ]
                      ).map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setRecurrenceTotal(preset.val)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            recurrenceTotal === preset.val
                              ? "bg-ink text-canvas"
                              : "bg-surface border border-border-subtle text-ink-secondary hover:text-ink"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    {editingItem && recurrenceTotal && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <label
                          htmlFor="recurrence-current"
                          className="text-xs font-medium text-ink-secondary"
                        >
                          Saat ini periode ke-
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id="recurrence-current"
                            type="number"
                            min={1}
                            max={Number(recurrenceTotal) || 360}
                            value={recurrenceCurrent}
                            onChange={(e) => setRecurrenceCurrent(e.target.value)}
                            className="pf-input h-9 w-20 px-2.5 text-xs text-center tabular-nums"
                          />
                          <span className="text-xs text-ink-muted tabular-nums">
                            / {recurrenceTotal}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="No. VA atau keterangan pembayaran..."
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full pf-btn-primary h-11 rounded-full text-sm cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? "Menyimpan..."
                  : editingItem
                  ? "Simpan Perubahan"
                  : "Simpan Kewajiban"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Pay Liability Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50">
          <div className="pf-card w-full sm:max-w-md rounded-b-none sm:rounded-2xl p-5 sm:p-6 pb-safe space-y-5 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold">Catat Pembayaran</h2>
                <p className="text-xs text-ink-muted">{payTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg hover:bg-surface-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePay} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Nominal Bayar (Sisa: {formatIDR(payTarget.remaining_amount)})
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={payTarget.remaining_amount}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full pf-input h-11 px-3.5 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Bayar Menggunakan Akun
                </label>
                <select
                  required
                  value={payAccountId}
                  onChange={(e) => setPayAccountId(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatIDR(a.balance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1">
                  Tanggal Pembayaran
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full pf-input h-10 px-3 text-sm"
                />
              </div>

              <p className="text-xs text-ink-muted">
                Pembayaran ini otomatis tercatat sebagai pengeluaran dan memotong saldo akun
                yang dipilih.
              </p>

              <button
                type="submit"
                disabled={paying}
                className="w-full pf-btn-primary h-11 rounded-full text-sm cursor-pointer disabled:opacity-60"
              >
                {paying ? "Memproses..." : "Konfirmasi Pembayaran"}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
