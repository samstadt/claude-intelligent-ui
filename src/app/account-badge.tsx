"use client";
import { useEffect, useState } from "react";
import { withBase } from "@/lib/base-path";
import { chooseAccount, chosenAccount } from "@/lib/account-choice";

const TITLE = "The Claude account answers are billed to. Set the accounts in .env (see README, Using a work account).";

/**
 * The Claude account answers go to, at the top left of the chat. With one account it is a label;
 * with several (CLAUDE_ACCOUNTS) it is a menu, and the pick applies from the next question on.
 */
export function AccountBadge() {
  const [accounts, setAccounts] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    fetch(withBase("/api/account"))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { accounts?: string[] } | null) => {
        const list = data?.accounts ?? [];
        // A remembered pick that .env no longer lists falls back to the default (the first).
        const stored = chosenAccount();
        const pick = stored && list.includes(stored) ? stored : (list[0] ?? null);
        chooseAccount(list.length > 1 ? pick : null);
        setAccounts(list);
        setCurrent(pick);
      })
      .catch(() => setAccounts([]));
  }, []);

  if (!accounts.length || !current) return null;
  if (accounts.length === 1) {
    return (
      <span className="account-badge" title={TITLE}>
        <span className="account-badge__dot" aria-hidden="true" />
        {current}
      </span>
    );
  }
  return (
    <label className="account-badge account-badge--menu" title={TITLE}>
      <span className="account-badge__dot" aria-hidden="true" />
      <select
        aria-label="Claude account"
        value={current}
        onChange={(e) => {
          chooseAccount(e.target.value);
          setCurrent(e.target.value);
        }}
      >
        {accounts.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
    </label>
  );
}
