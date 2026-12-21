import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

// A running tally of what each account used, by day, kept in .local/usage.json in the
// project folder (git-ignored). It counts this app's own answers only, and its costs are
// estimates from list prices: the Claude Console's Usage and Cost pages are the bill.

/** What one answer used, from the API's usage numbers. */
export type AnswerUsage = {
  model: string;
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  webSearches: number;
  webFetches: number;
  mcpCalls: number;
};

/** Totals over some days. cost is in US dollars; unpriced counts answers on a model with no price here. */
export type Totals = {
  questions: number;
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  webSearches: number;
  webFetches: number;
  mcpCalls: number;
  cost: number;
  unpriced: number;
};

type Store = { accounts: Record<string, Record<string, Totals>> };

// US dollars per million tokens: input, output, cache read, 5-minute cache write.
// From https://platform.claude.com/docs/en/about-claude/pricing (December 2026).
const PRICES: Record<string, [number, number, number, number]> = {
  "claude-fable-5-2": [8, 40, 0.2, 10],
  "claude-fable-5-1": [10, 50, 0.25, 12.5],
  "claude-fable-5": [10, 50, 1, 12.5],
  "claude-opus-5-5": [4, 20, 0.2, 5],
  "claude-opus-5": [5, 25, 0.5, 6.25],
  "claude-opus-4-8": [5, 25, 0.5, 6.25],
  "claude-opus-4-7": [5, 25, 0.5, 6.25],
  "claude-opus-4-6": [5, 25, 0.5, 6.25],
  "claude-sonnet-5-5": [2, 10, 0.1, 2.5],
  "claude-sonnet-5": [2, 10, 0.2, 2.5],
  "claude-sonnet-4-6": [3, 15, 0.3, 3.75],
  // Haiku 5.5 at its price for prompts up to 100,000 tokens, which covers this app's.
  "claude-haiku-5-5": [0.1, 0.5, 0.01, 0.125],
  "claude-haiku-4-5": [1, 5, 0.1, 1.25],
};
/** Web search: $10 per 1,000 searches. Web fetch has no charge beyond tokens. */
const PER_SEARCH = 0.01;

/** The estimated cost of one answer in US dollars, or null for a model with no price here. */
export function estimateCost(u: AnswerUsage): number | null {
  const price = PRICES[u.model] ?? PRICES[u.model.replace(/-\d{8}$/, "")];
  if (!price) return null;
  const [inP, outP, readP, writeP] = price;
  return (u.input * inP + u.output * outP + u.cacheRead * readP + u.cacheWrite * writeP) / 1e6 + u.webSearches * PER_SEARCH;
}

export const emptyTotals = (): Totals => ({
  questions: 0,
  input: 0,
  cacheRead: 0,
  cacheWrite: 0,
  output: 0,
  webSearches: 0,
  webFetches: 0,
  mcpCalls: 0,
  cost: 0,
  unpriced: 0,
});

/** The day in this computer's time zone, as YYYY-MM-DD. */
export const dayKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const fileIn = (dir: string) => join(dir, ".local", "usage.json");

function read(dir: string): Store {
  try {
    const store = JSON.parse(readFileSync(fileIn(dir), "utf8")) as Store;
    if (store && typeof store.accounts === "object" && store.accounts) return store;
  } catch {
    // No tally yet, or an unreadable one: start again.
  }
  return { accounts: {} };
}

/** Adds one answer to the account's tally for today. A failure to save is logged, not thrown. */
export function recordUsage(account: string, u: AnswerUsage, dir = process.cwd(), now = new Date()) {
  try {
    const store = read(dir);
    const days = (store.accounts[account] ??= {});
    const t = (days[dayKey(now)] ??= emptyTotals());
    const cost = estimateCost(u);
    t.questions += 1;
    t.input += u.input;
    t.cacheRead += u.cacheRead;
    t.cacheWrite += u.cacheWrite;
    t.output += u.output;
    t.webSearches += u.webSearches;
    t.webFetches += u.webFetches;
    t.mcpCalls += u.mcpCalls;
    if (cost === null) t.unpriced += 1;
    else t.cost += cost;
    const file = fileIn(dir);
    mkdirSync(dirname(file), { recursive: true });
    // Write a new file and swap it in, so a crash can't leave half a tally.
    writeFileSync(`${file}.tmp`, JSON.stringify(store, null, 1));
    renameSync(`${file}.tmp`, file);
  } catch (err) {
    console.error("[usage] couldn't save the tally:", err);
  }
}

function add(into: Totals, t: Totals) {
  for (const key of Object.keys(into) as (keyof Totals)[]) into[key] += t[key] ?? 0;
}

/** An account's totals by day (YYYY-MM-DD in this computer's time zone). */
export const accountDays = (account: string, dir = process.cwd()): Record<string, Totals> => read(dir).accounts[account] ?? {};

/** An account's totals for today, the last 7 and 30 days (today included) and all time. */
export function usageSummary(account: string, dir = process.cwd(), now = new Date()) {
  const days = accountDays(account, dir);
  const since = (n: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (n - 1));
    return dayKey(d);
  };
  const periods = { today: since(1), week: since(7), month: since(30) };
  const result = { today: emptyTotals(), week: emptyTotals(), month: emptyTotals(), all: emptyTotals(), since: "" };
  for (const [day, t] of Object.entries(days)) {
    add(result.all, t);
    if (day >= periods.month) add(result.month, t);
    if (day >= periods.week) add(result.week, t);
    if (day >= periods.today) add(result.today, t);
    if (!result.since || day < result.since) result.since = day;
  }
  return result;
}
