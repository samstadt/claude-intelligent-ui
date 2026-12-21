"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { withBase } from "@/lib/base-path";
import { chooseAccount, chosenAccount } from "@/lib/account-choice";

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
type Usage = { account: string; today: Totals; week: Totals; month: Totals; all: Totals; since: string };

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
      </div>
    </section>
  );
}
