import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { estimateCost, recordUsage, usageSummary, type AnswerUsage } from "./usage";

const answer = (over: Partial<AnswerUsage> = {}): AnswerUsage => ({
  model: "claude-opus-5-5",
  input: 1000,
  cacheRead: 15000,
  cacheWrite: 2000,
  output: 2000,
  webSearches: 0,
  webFetches: 0,
  mcpCalls: 0,
  ...over,
});

describe("estimateCost", () => {
  it("prices tokens, cache and searches at list prices", () => {
    // 1000×4 + 2000×20 + 15000×0.2 + 2000×5 = 57,000 per million = $0.057, plus 2 searches at $0.01.
    expect(estimateCost(answer({ webSearches: 2 }))).toBeCloseTo(0.077, 6);
  });
  it("has no price for an unknown model", () => {
    expect(estimateCost(answer({ model: "claude-unknown-9" }))).toBeNull();
  });
});

describe("recordUsage and usageSummary", () => {
  it("adds answers up by account and period", () => {
    const dir = mkdtempSync(join(tmpdir(), "usage-"));
    const today = new Date(2026, 11, 21, 12);
    const tenDaysAgo = new Date(2026, 11, 11, 12);
    recordUsage("Personal", answer({ webSearches: 1 }), dir, today);
    recordUsage("Personal", answer({ webFetches: 2 }), dir, today);
    recordUsage("Personal", answer(), dir, tenDaysAgo);
    recordUsage("Work", answer({ model: "claude-unknown-9" }), dir, today);

    const personal = usageSummary("Personal", dir, today);
    expect(personal.today.questions).toBe(2);
    expect(personal.today.webSearches).toBe(1);
    expect(personal.today.webFetches).toBe(2);
    expect(personal.week.questions).toBe(2);
    expect(personal.month.questions).toBe(3);
    expect(personal.all.output).toBe(6000);
    expect(personal.since).toBe("2026-12-11");

    const work = usageSummary("Work", dir, today);
    expect(work.today).toMatchObject({ questions: 1, cost: 0, unpriced: 1 });
    expect(usageSummary("Nobody", dir, today).all.questions).toBe(0);
  });
});
