"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { withBase } from "@/lib/base-path";
import { chooseAccount, chosenAccount } from "@/lib/account-choice";
import type { BudgetStatus } from "@/lib/budget";

const TITLE = "The Claude account answers are billed to, and what it has used here.";

type Totals = {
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
type Usage = {
  account: string;
  today: Totals;
  week: Totals;
  month: Totals;
  all: Totals;
  since: string;
  budget: BudgetStatus | null;
  budgetProblems: string[];
};

/**
 * The Claude account answers go to, at the top left of the chat. Clicking it opens a menu with
 * what the account has used through this app; with several accounts (CLAUDE_ACCOUNTS) the menu
 * also lists them, and the pick applies from the next question on.
 */
export function AccountBadge() {
  const [accounts, setAccounts] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [usage, setUsage] = useState<Usage | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    fetch(withBase("/api/account"))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { accounts?: string[] } | null) => {
        const names = data?.accounts ?? [];
        // A remembered pick that .env no longer lists falls back to the default (the first).
        const stored = chosenAccount();
        const pick = stored && names.includes(stored) ? stored : (names[0] ?? null);
        chooseAccount(names.length > 1 ? pick : null);
        setAccounts(names);
        setCurrent(pick);
      })
      .catch(() => setAccounts([]));
  }, []);

  // While open: close on a click anywhere else, and load the current account's usage.
  useEffect(() => {
    if (!open || !current) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    let live = true;
    fetch(withBase(`/api/usage?account=${encodeURIComponent(current)}`))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Usage | null) => live && setUsage(data))
      .catch(() => live && setUsage(null));
    return () => {
      live = false;
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, current]);

  useEffect(() => {
    if (open) (list.current ?? panel.current)?.focus();
  }, [open]);

  if (!accounts.length || !current) return null;
  const several = accounts.length > 1;

  const openMenu = () => {
    setActive(Math.max(0, accounts.indexOf(current)));
    setUsage(null);
    setOpen(true);
  };
  const close = (focusButton: boolean) => {
    setOpen(false);
    if (focusButton) button.current?.focus();
  };
  const pick = (name: string) => {
    chooseAccount(name);
    setCurrent(name);
    close(true);
  };
  const onListKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") setActive((i) => (i + 1) % accounts.length);
    else if (e.key === "ArrowUp") setActive((i) => (i - 1 + accounts.length) % accounts.length);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(accounts.length - 1);
    else if (e.key === "Enter" || e.key === " ") pick(accounts[active]);
    else return;
    e.preventDefault();
  };

  return (
    <div className="account-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="account-badge"
        title={open ? undefined : TITLE}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Claude account: ${current}`}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openMenu();
          }
        }}
      >
        <span className="account-badge__dot" aria-hidden="true" />
        {current}
        <span className="account-badge__chevron" aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={panel}
          className="account-menu__panel"
          role="dialog"
          aria-label="Claude account"
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape") close(true);
            else if (e.key === "Tab") close(false);
          }}
        >
          {several && (
            <>
              <div className="account-menu__heading">Answers billed to</div>
              <ul
                ref={list}
                className="account-menu__list"
                role="listbox"
                tabIndex={-1}
                aria-label="Claude account"
                aria-activedescendant={`account-option-${active}`}
                onKeyDown={onListKey}
              >
                {accounts.map((name, i) => (
                  <li
                    key={name}
                    id={`account-option-${i}`}
                    className="account-menu__option"
                    role="option"
                    aria-selected={name === current}
                    data-active={i === active}
                    onPointerEnter={() => setActive(i)}
                    onClick={() => pick(name)}
                  >
                    <span className="account-badge__dot" aria-hidden="true" />
                    {name}
                    <span className="account-menu__check" aria-hidden="true">
                      {name === current ? "✓" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <UsagePanel account={current} usage={usage} />
        </div>
      )}
    </div>
  );
}

const money = (t: Totals) => {
  if (!t.questions) return "–";
  const cost = t.cost < 0.01 && t.cost > 0 ? "<$0.01" : `$${t.cost.toFixed(2)}`;
  return t.unpriced ? `${cost}+` : cost;
};
const tokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
const shortDate = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

/** What the account used through this app: questions, web tools and an estimated cost. */
function UsagePanel({ account, usage }: { account: string; usage: Usage | null }) {
  const rows: [string, Totals | undefined][] = [
    ["Today", usage?.today],
    ["7 days", usage?.week],
    ["30 days", usage?.month],
    ["All time", usage?.all],
  ];
  const today = usage?.today;
  return (
    <section className="account-usage" aria-label={`Usage on ${account}`}>
      <div className="account-usage__title">
        Usage on {account}
        {usage?.since && <span> · since {shortDate(usage.since)}</span>}
      </div>
      {usage?.budget && <BudgetMeter budget={usage.budget} />}
      {usage?.budgetProblems.length ? (
        <div className="account-usage__problem">
          Couldn&apos;t read {usage.budgetProblems.map((p) => `“${p}”`).join(", ")} in CLAUDE_BUDGETS. Write budgets
          like Personal=20/week.
        </div>
      ) : null}
      <table className="account-usage__table">
        <thead>
          <tr>
            <th scope="col" />
            <th scope="col">Questions</th>
            <th scope="col">Searches</th>
            <th scope="col">Fetches</th>
            <th scope="col">Est. cost</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, t]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{t ? t.questions : "…"}</td>
              <td>{t ? t.webSearches : "…"}</td>
              <td>{t ? t.webFetches : "…"}</td>
              <td>{t ? money(t) : "…"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {today && today.questions > 0 && (
        <div className="account-usage__tokens">
          Tokens today: {tokens(today.input + today.cacheWrite)} input, {tokens(today.cacheRead)} from cache,{" "}
          {tokens(today.output)} output{today.mcpCalls ? `; ${today.mcpCalls} MCP calls` : ""}
        </div>
      )}
      <div className="account-usage__note">
        Answers from this app only, estimated at list prices. The Claude Console&apos;s Usage page has the bill.
        {usage && !usage.budget && " Set a budget with CLAUDE_BUDGETS in .env."}
      </div>
    </section>
  );
}

const dollars = (n: number) => (n > 0 && n < 0.01 ? "<$0.01" : `$${n.toFixed(n >= 100 || Number.isInteger(n) ? 0 : 2)}`);
const time = (d: Date) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const weekday = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long" });
const monthDay = (d: Date) => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
const DAY = 86_400_000;

/** The budget as a bar: spending so far, and a marker for how far through the period it is. */
function BudgetMeter({ budget }: { budget: BudgetStatus }) {
  const now = new Date();
  const start = new Date(budget.start);
  const resets = new Date(budget.resetsAt);
  const passAt = budget.passAt ? new Date(budget.passAt) : null;
  const { period } = budget;
  const noun = period === "day" ? "today" : `this ${period}`;
  const name = period === "day" ? "Today" : `This ${period}`;
  // The reset as people say it: midnight, Monday, or Jan 1 (each at 12:00 AM local time).
  const reset =
    period === "day" ? "the midnight reset" : period === "week" ? `${weekday(resets)}'s reset` : `the ${monthDay(resets)} reset`;
  const resetsLine =
    period === "day" ? "Resets at midnight" : period === "week" ? `Resets ${weekday(resets)} ${time(resets)}` : `Resets ${monthDay(resets)}`;
  const spent = `${dollars(budget.spent)}${budget.unpriced ? "+" : ""}`;

  let summary: string;
  if (budget.status === "over") summary = `Over budget: ${spent} of ${dollars(budget.amount)} spent ${noun}.`;
  else if (budget.status === "none") summary = `Nothing spent ${noun} yet.`;
  else if (budget.status === "early") summary = `${spent} spent so far ${noun}; too early to tell the pace.`;
  else if (budget.status === "behind" && passAt) {
    const when =
      period === "day" || passAt.toDateString() === now.toDateString()
        ? `around ${time(passAt)}`
        : period === "week"
          ? `on ${weekday(passAt)}`
          : `around ${monthDay(passAt)}`;
    summary = `At this pace you'll pass it ${when}, before ${reset}.`;
  } else summary = `On track. You should reach ${reset} with room to spare.`;

  const days = Math.round((resets.getTime() - start.getTime()) / DAY);
  const dayNow = Math.min(days, Math.floor((now.getTime() - start.getTime()) / DAY) + 1);
  const nowLabel = period === "day" ? `Now: ${time(now)}` : `Now: day ${dayNow} of ${days}`;
  const fill = Math.min(1, budget.spent / budget.amount);
  const align = budget.elapsed < 0.25 ? "start" : budget.elapsed > 0.75 ? "end" : "middle";

  return (
    <div className="budget" data-status={budget.status}>
      <div className="budget__summary">{summary}</div>
      <div className="budget__row">
        <div>
          <div className="budget__name">{name}</div>
          <div className="budget__reset">{resetsLine}</div>
        </div>
        <div className="budget__amount">
          {spent} / {dollars(budget.amount)}
        </div>
      </div>
      <div
        className="budget__bar"
        role="meter"
        aria-label={`Spent ${noun}`}
        aria-valuemin={0}
        aria-valuemax={budget.amount}
        aria-valuenow={Math.min(budget.spent, budget.amount)}
        aria-valuetext={`${spent} of ${dollars(budget.amount)}`}
      >
        <div className="budget__fill" style={{ width: `${fill * 100}%` }} />
        <div className="budget__now" style={{ left: `${budget.elapsed * 100}%` }} />
      </div>
      <div className="budget__caption">
        <span data-align={align} style={{ left: `${budget.elapsed * 100}%` }}>
          {nowLabel}
        </span>
      </div>
    </div>
  );
}
