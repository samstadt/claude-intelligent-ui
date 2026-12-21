import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** A Claude account the app can bill: a name to show, and the `ant` sign-in profile behind it. */
export type Account = {
  label: string;
  /** The `ant auth login --profile` name; null means the SDK's usual credential order. */
  profile: string | null;
};

/** The request header the page names its chosen account in. */
export const ACCOUNT_HEADER = "x-claude-account";

const PROFILE_NAME = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * The accounts to offer. CLAUDE_ACCOUNTS lists them as Label=profile pairs, comma-separated
 * (e.g. "Personal=default,Work=work"); the first is the default. Unset, there is one account,
 * using whatever credentials the SDK finds, named by accountLabel().
 */
export function accounts(): Account[] {
  const list: Account[] = [];
  for (const entry of (process.env.CLAUDE_ACCOUNTS ?? "").split(",")) {
    const [rawLabel, rawProfile] = entry.split("=");
    const label = rawLabel?.trim().slice(0, 40);
    const profile = rawProfile?.trim();
    // A malformed entry is skipped rather than guessed at.
    if (!label || !profile || !PROFILE_NAME.test(profile) || list.some((a) => a.label === label)) continue;
    list.push({ label, profile });
  }
  return list.length ? list : [{ label: accountLabel(), profile: null }];
}

/** The account a request asked for, the default when it named none, or null for a name not offered. */
export function accountFor(requested: string | null): Account | null {
  const all = accounts();
  if (!requested) return all[0];
  return all.find((a) => a.label === requested) ?? null;
}

/**
 * The name for the single account used when CLAUDE_ACCOUNTS is unset. It follows the order the
 * Anthropic SDK picks credentials in: an API key, then a token, then the sign-in profile named by
 * ANTHROPIC_PROFILE, else the one `ant auth login` made active. CLAUDE_ACCOUNT_LABEL, if set, wins.
 */
export function accountLabel(): string {
  const env = process.env;
  if (env.CLAUDE_ACCOUNT_LABEL?.trim()) return env.CLAUDE_ACCOUNT_LABEL.trim().slice(0, 40);
  if (env.ANTHROPIC_API_KEY) return "API key";
  if (env.ANTHROPIC_AUTH_TOKEN) return "Auth token";
  if (env.ANTHROPIC_PROFILE?.trim()) return `Profile: ${env.ANTHROPIC_PROFILE.trim()}`;
  try {
    const dir = env.ANTHROPIC_CONFIG_DIR || join(env.XDG_CONFIG_HOME || join(homedir(), ".config"), "anthropic");
    const active = readFileSync(join(dir, "active_config"), "utf8").trim();
    if (active) return `Profile: ${active}`;
  } catch {
    // Not signed in with `ant`: nothing to name.
  }
  return "Not signed in";
}
