import type { PlanInput, PlanResult } from "../types";

export type OptionKey = "cook" | "order" | "goOut";

export interface BudgetStatus {
  within: boolean;
  /** ₹ over budget (0 when within). */
  over: number;
}

export function budgetStatus(amount: number, budget: number): BudgetStatus {
  const a = Math.round(amount);
  const over = Math.max(0, a - Math.round(budget));
  return { within: over === 0, over };
}

export interface Comparable {
  key: OptionKey;
  label: string;
  /** Amount compared against the budget: per head in friends mode. */
  amount: number;
}

/**
 * The amount for each option that should be compared against the budget.
 * Solo: totals. Friends: per head (budget is per head). The go-out teaser
 * shown in solo mode is not a real option and is excluded.
 */
export function comparableAmounts(plan: PlanResult, input: PlanInput): Comparable[] {
  const heads = input.mode === "friends" ? Math.max(1, input.headcount) : 1;
  const out: Comparable[] = [];
  if (plan.cook) out.push({ key: "cook", label: "Cooking", amount: plan.cook.total / heads });
  if (plan.order) out.push({ key: "order", label: "Ordering in", amount: plan.order.total / heads });
  if (plan.goOut && !plan.goOut.teaser && plan.goOut.estimates.length > 0) {
    out.push({ key: "goOut", label: "Going out", amount: plan.goOut.estimates[plan.goOut.bestIndex].perHead });
  }
  return out;
}

/** "Cooking saves you ₹120 tonight": cheapest option vs the next cheapest. */
export function savings(options: Comparable[]): { cheapest: Comparable; next: Comparable; saves: number } | null {
  if (options.length < 2) return null;
  const sorted = [...options].sort((a, b) => a.amount - b.amount);
  const saves = Math.round(sorted[1].amount) - Math.round(sorted[0].amount);
  return { cheapest: sorted[0], next: sorted[1], saves };
}
