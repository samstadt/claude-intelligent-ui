import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Which Claude account the server's requests are billed to, for the label in the chat header.
 * It follows the order the Anthropic SDK picks credentials in: an API key, then a token, then
 * the sign-in profile named by ANTHROPIC_PROFILE, else the one `ant auth login` made active.
 * CLAUDE_ACCOUNT_LABEL, if set, is shown instead (e.g. "Personal" or "Work").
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
