"use client";
import { useEffect, useState } from "react";
import { withBase } from "@/lib/base-path";

/** The Claude account answers are billed to, from /api/account. Hidden until it loads. */
export function AccountBadge() {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    fetch(withBase("/api/account"))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { label?: string } | null) => setLabel(data?.label ?? null))
      .catch(() => setLabel(null));
  }, []);
  if (!label) return null;
  return (
    <span className="account-badge" title="The Claude account answers are billed to. Change it in .env (see README, Settings).">
      <span className="account-badge__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
