"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { withBase } from "@/lib/base-path";
import { chooseAccount, chosenAccount } from "@/lib/account-choice";

const TITLE = "The Claude account answers are billed to. Set the accounts in .env (see README, Switching accounts).";

/**
 * The Claude account answers go to, at the top left of the chat. With one account it is a label;
 * with several (CLAUDE_ACCOUNTS) it is a menu, and the pick applies from the next question on.
 */
export function AccountBadge() {
  const [accounts, setAccounts] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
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

  // Close on a click anywhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    list.current?.focus();
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  if (!accounts.length || !current) return null;
  if (accounts.length === 1) {
    return (
      <span className="account-badge" title={TITLE}>
        <span className="account-badge__dot" aria-hidden="true" />
        {current}
      </span>
    );
  }

  const openMenu = () => {
    setActive(Math.max(0, accounts.indexOf(current)));
    setOpen(true);
  };
  const pick = (name: string) => {
    chooseAccount(name);
    setCurrent(name);
    setOpen(false);
    button.current?.focus();
  };
  const onListKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") setActive((i) => (i + 1) % accounts.length);
    else if (e.key === "ArrowUp") setActive((i) => (i - 1 + accounts.length) % accounts.length);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(accounts.length - 1);
    else if (e.key === "Enter" || e.key === " ") pick(accounts[active]);
    else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      if (e.key === "Escape") button.current?.focus();
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div className="account-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="account-badge"
        title={open ? undefined : TITLE}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Claude account: ${current}`}
        onClick={() => (open ? setOpen(false) : openMenu())}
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
        <ul
          ref={list}
          className="account-menu__list"
          role="listbox"
          tabIndex={-1}
          aria-label="Claude account"
          aria-activedescendant={`account-option-${active}`}
          onKeyDown={onListKey}
        >
          <li className="account-menu__heading" role="presentation">
            Answers billed to
          </li>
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
      )}
    </div>
  );
}
