export function formatIDR(value: number | undefined | null): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatShortIDR(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1)} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toFixed(0)} rb`;
  }
  return formatIDR(value);
}

export function getLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateID(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatShortDateID(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(d);
}

export function formatWeekdayDateID(dateStr: string | null | undefined): string {
  if (!dateStr) return "-";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDueBadge(days: number, status: string): {
  label: string;
  tone: "positive" | "warning" | "negative" | "neutral";
} {
  if (status === "paid") {
    return { label: "Lunas", tone: "positive" };
  }
  if (days < 0) {
    return { label: `Terlambat ${Math.abs(days)} hari`, tone: "negative" };
  }
  if (days === 0) {
    return { label: "Jatuh tempo hari ini", tone: "negative" };
  }
  if (days <= 3) {
    return { label: `${days} hari lagi`, tone: "negative" };
  }
  if (days <= 7) {
    return { label: `${days} hari lagi`, tone: "warning" };
  }
  return { label: `${days} hari lagi`, tone: "neutral" };
}

export const LIABILITY_CATEGORY_LABELS: Record<string, string> = {
  bill: "Tagihan Rutin",
  installment: "Cicilan",
  debt: "Utang / Kartu Kredit",
  subscription: "Langganan",
  tax: "Pajak",
  other: "Lainnya",
};

export const FREQUENCY_LABELS: Record<string, string> = {
  once: "Sekali",
  monthly: "Bulanan",
  biweekly: "2 Mingguan",
  weekly: "Mingguan",
};

export const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  bank: "Rekening Bank",
  ewallet: "E-Wallet",
  cash: "Tunai",
  investment: "Investasi",
};
