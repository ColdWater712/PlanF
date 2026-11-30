export interface User {
  id: number;
  name: string;
  email: string;
  currency: string;
  monthly_savings_target_pct: number;
  safety_buffer_amount: number;
}

export interface Account {
  id: number;
  name: string;
  type: "cash" | "bank" | "ewallet" | "investment";
  balance: number;
  color: string;
  is_liquid: boolean;
  is_active: boolean;
}

export interface Category {
  id: number;
  name: string;
  type: "income" | "expense";
  icon: string;
  color: string;
  monthly_budget_limit: number | null;
}

export interface Transaction {
  id: number;
  account_id: number;
  category_id: number | null;
  liability_id: number | null;
  type: "income" | "expense";
  amount: number;
  transaction_date: string;
  description: string;
  notes: string | null;
  account?: { id: number; name: string; type: string; color: string };
  category?: { id: number; name: string; color: string; icon: string } | null;
  liability?: { id: number; name: string } | null;
}

export interface Liability {
  id: number;
  name: string;
  category: "bill" | "installment" | "debt" | "subscription" | "tax" | "other";
  total_amount: number;
  paid_amount: number;
  remaining_amount: number;
  due_date: string;
  days_until_due: number;
  status: "unpaid" | "partial" | "paid" | "overdue";
  priority: "critical" | "high" | "medium" | "low";
  is_recurring: boolean;
  recurrence_interval: "none" | "monthly" | "yearly";
  recurrence_total: number | null;
  recurrence_current: number;
  notes: string | null;
}

export interface IncomeSchedule {
  id: number;
  account_id: number | null;
  name: string;
  amount: number;
  expected_date: string;
  frequency: "once" | "monthly" | "biweekly" | "weekly";
  is_active: boolean;
  notes: string | null;
  account?: { id: number; name: string; type: string } | null;
}

export interface SavingsGoal {
  id: number;
  name: string;
  target_amount: number;
  current_amount: number;
  progress_pct: number;
  deadline: string | null;
  priority: "high" | "medium" | "low";
  color: string;
}

export interface TimelineEvent {
  date: string;
  original_date?: string;
  type: "start" | "income" | "liability" | "simulation";
  id?: number | null;
  name: string;
  category?: string;
  priority?: string;
  amount: number;
  balance_after: number;
  status: "safe" | "tight" | "deficit";
  is_overdue?: boolean;
  days_from_today: number;
}

export interface WeeklyPlanLiabilityRef {
  name: string;
  amount: number;
  due_date: string;
  cycle_label: string | null;
}

export interface WeeklyPlanItem {
  week_number: number;
  week_start: string;
  week_end: string;
  due_this_week_total: number;
  due_this_week_items: WeeklyPlanLiabilityRef[];
  due_next_week_total: number;
  due_next_week_items: WeeklyPlanLiabilityRef[];
  required_balance_end_of_week: number;
  required_with_buffer: number;
  projected_balance_end_of_week: number;
  shortfall: number;
  surplus: number;
  status: "safe" | "tight" | "shortfall";
}

export interface AutoBudgetReport {
  horizon_days: number;
  horizon_start?: string;
  horizon_end?: string;
  generated_at: string;
  status: "healthy" | "tight" | "deficit";
  summary: {
    current_liquid_balance: number;
    total_net_worth: number;
    total_upcoming_liabilities: number;
    overdue_liabilities_total: number;
    expected_income_in_horizon: number;
    savings_reserve: number;
    safety_buffer: number;
    savings_target_pct: number;
    min_projected_balance: number;
    projected_end_balance: number;
    deficit_amount: number;
    safe_to_spend_total: number;
    safe_to_spend_daily: number;
    safe_to_spend_weekly: number;
  };
  bottleneck: {
    liability_id: number | null;
    name: string;
    due_date: string;
    days_until_due: number;
    amount: number;
    projected_balance_after: number;
    max_spend_until_due: number;
    daily_limit_until_due: number;
  } | null;
  timeline: TimelineEvent[];
  weekly_plan?: WeeklyPlanItem[];
  allocations: {
    label: string;
    amount: number;
    color: string;
    description: string;
  }[];
}

export interface DashboardData {
  monthly_summary: {
    month_label: string;
    income: number;
    expense: number;
    net_cashflow: number;
    savings_rate_pct: number;
  };
  liability_windows?: {
    days_7: { total: number; count: number };
    days_14: { total: number; count: number };
    days_30: { total: number; count: number };
  };
  auto_budget: AutoBudgetReport;
  trend: { month: string; income: number; expense: number; net: number }[];
  category_breakdown: {
    id: number;
    name: string;
    color: string;
    spent: number;
    limit: number | null;
    usage_pct: number | null;
  }[];
  upcoming_liabilities: Liability[];
  recent_transactions: Transaction[];
  accounts: Account[];
  savings_goals: SavingsGoal[];
}
