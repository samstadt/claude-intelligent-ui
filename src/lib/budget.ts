import { dayKey, type Totals } from "@/lib/usage";

// Spending budgets per account, set in .env and checked against this app's own usage tally
// (src/lib/usage.ts). CLAUDE_BUDGETS lists them as Label=amount/period pairs, comma-separated:
// "Personal=20/week,Work=50/month". The amount is US dollars; the period is day, week (Monday
// to Sunday) or month (calendar month), in this computer's time zone. "*" sets one for every
// account without its own. A budget only shows how spending is going: nothing stops at it.

export type Period = "day" | "week" | "month";
export type Budget = { amount: number; period: Period };

const PERIODS: Record<string, Period> = {
  day: "day",
  daily: "day",
  week: "week",
  weekly: "week",
  month: "month",
  monthly: "month",
};

/** The budgets in CLAUDE_BUDGETS by account label, and the entries that couldn't be read. */
export function parseBudgets(value = process.env.CLAUDE_BUDGETS ?? "") {
  const budgets = new Map<string, Budget>();
  const problems: string[] = [];
  for (const raw of value.split(",")) {
    const entry = raw.trim();
    if (!entry) continue;
    const at = entry.lastIndexOf("=");
    const label = at > 0 ? entry.slice(0, at).trim() : "";
    const match = /^\$?\s*(\d+(?:\.\d+)?)\s*\/\s*([a-z]+)$/i.exec(entry.slice(at + 1).trim());
    const amount = match ? Number(match[1]) : NaN;
    const period = match ? PERIODS[match[2].toLowerCase()] : undefined;
    if (!label || !period || !(amount > 0) || amount > 1_000_000) {
      problems.push(entry);
      continue;
    }
    if (!budgets.has(label)) budgets.set(label, { amount, period });
  }
  return { budgets, problems };
}

/** The budget for an account: its own, else the "*" one, else none. */
export function budgetFor(label: string, value?: string) {
  const { budgets, problems } = parseBudgets(value);
  return { budget: budgets.get(label) ?? budgets.get("*") ?? null, problems };
}

/** When the period around `now` started and when it resets, in local time. */
export function periodBounds(period: Period, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === "week") start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // back to Monday
  if (period === "month") start.setDate(1);
  const end = new Date(start);
  if (period === "day") end.setDate(end.getDate() + 1);
  if (period === "week") end.setDate(end.getDate() + 7);
  if (period === "month") end.setMonth(end.getMonth() + 1);
  return { start, end };
}

/**
 * How spending is going against a budget. `elapsed` is how far through the period `now` is
 * (0 to 1). `passAt` is when spending reaches the budget at the pace so far, if that is before
 * the reset; it is left out early in the period, when one answer would swing the pace.
 */
export function budgetStatus(budget: Budget, days: Record<string, Totals>, now = new Date()) {
  const { start, end } = periodBounds(budget.period, now);
  const from = dayKey(start);
  const to = dayKey(now);
  let spent = 0;
  let unpriced = 0;
  for (const [day, t] of Object.entries(days)) {
    if (day < from || day > to) continue;
    spent += t.cost;
    unpriced += t.unpriced;
  }
  const length = end.getTime() - start.getTime();
  const sinceStart = now.getTime() - start.getTime();
  const elapsed = Math.min(1, Math.max(0, sinceStart / length));
  let status: "none" | "early" | "ok" | "behind" | "over";
  let passAt: Date | null = null;
  if (spent >= budget.amount) status = "over";
  else if (spent <= 0) status = "none";
  else if (elapsed < 0.1) status = "early";
  else {
    const at = new Date(start.getTime() + (budget.amount / spent) * sinceStart);
    if (at < end) passAt = at;
    status = passAt ? "behind" : "ok";
  }
  return {
    ...budget,
    spent,
    unpriced,
    status,
    elapsed,
    start: start.toISOString(),
    resetsAt: end.toISOString(),
    passAt: passAt?.toISOString() ?? null,
  };
}
export type BudgetStatus = ReturnType<typeof budgetStatus>;
