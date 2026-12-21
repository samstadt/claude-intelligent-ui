import { describe, expect, it } from "vitest";
import { budgetFor, budgetStatus, parseBudgets, periodBounds } from "./budget";
import { emptyTotals } from "./usage";

const spent = (cost: number) => ({ ...emptyTotals(), questions: 1, cost });

describe("parseBudgets", () => {
  it("reads Label=amount/period pairs and reports the rest", () => {
    const { budgets, problems } = parseBudgets("Personal=20/week, Work=$50.5/monthly,*=2/day,Bad=5/fortnight,Nope");
    expect(budgets.get("Personal")).toEqual({ amount: 20, period: "week" });
    expect(budgets.get("Work")).toEqual({ amount: 50.5, period: "month" });
    expect(budgets.get("*")).toEqual({ amount: 2, period: "day" });
    expect(problems).toEqual(["Bad=5/fortnight", "Nope"]);
  });
  it("falls back to the * budget, and to none", () => {
    expect(budgetFor("Other", "Personal=20/week,*=5/day").budget).toEqual({ amount: 5, period: "day" });
    expect(budgetFor("Other", "Personal=20/week").budget).toBeNull();
  });
});

describe("periodBounds", () => {
  it("runs weeks Monday to Monday and months by the calendar", () => {
    const wednesday = new Date(2026, 11, 23, 15);
    expect(periodBounds("week", wednesday)).toEqual({ start: new Date(2026, 11, 21), end: new Date(2026, 11, 28) });
    expect(periodBounds("week", new Date(2026, 11, 27, 9)).start).toEqual(new Date(2026, 11, 21)); // Sunday
    expect(periodBounds("month", wednesday)).toEqual({ start: new Date(2026, 11, 1), end: new Date(2027, 0, 1) });
    expect(periodBounds("day", wednesday)).toEqual({ start: new Date(2026, 11, 23), end: new Date(2026, 11, 24) });
  });
});

describe("budgetStatus", () => {
  const week = { amount: 20, period: "week" as const };
  const thursdayNoon = new Date(2026, 11, 24, 12); // 3.5 days into the week

  it("counts only this period's days", () => {
    const days = { "2026-12-20": spent(9), "2026-12-21": spent(2), "2026-12-24": spent(1) };
    const s = budgetStatus(week, days, thursdayNoon);
    expect(s.spent).toBeCloseTo(3);
    expect(s.elapsed).toBeCloseTo(0.5);
    expect(s.status).toBe("ok");
    expect(s.passAt).toBeNull();
  });
  it("says when the pace passes the budget", () => {
    const s = budgetStatus(week, { "2026-12-22": spent(15) }, thursdayNoon);
    expect(s.status).toBe("behind");
    // $15 in 3.5 days reaches $20 after 4⅔ days: Friday 4 PM.
    expect(new Date(s.passAt!)).toEqual(new Date(2026, 11, 25, 16));
  });
  it("marks over budget, nothing spent and too early to tell", () => {
    expect(budgetStatus(week, { "2026-12-22": spent(25) }, thursdayNoon).status).toBe("over");
    expect(budgetStatus(week, {}, thursdayNoon).status).toBe("none");
    expect(budgetStatus(week, { "2026-12-21": spent(1) }, new Date(2026, 11, 21, 9)).status).toBe("early");
  });
});
