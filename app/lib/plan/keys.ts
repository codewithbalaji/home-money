/** Everything lives under ["plan"] so one invalidate refreshes the whole tab. */
export const planKeys = {
  all: ["plan"] as const,
  debts: ["plan", "debts"] as const,
  debt: (id: string) => ["plan", "debt", id] as const,
  payments: (id: string) => ["plan", "payments", id] as const,
  series: (id: string, from: string, to: string) => ["plan", "series", id, from, to] as const,
  bills: ["plan", "bills"] as const,
  upcoming: (days: number) => ["plan", "upcoming", days] as const,
  budgets: (from: string, to: string) => ["plan", "budgets", from, to] as const,
  budgetRows: (month: string) => ["plan", "budget-rows", month] as const,
  goals: ["plan", "goals"] as const,
  ref: ["plan", "ref"] as const,
};
