import { readFileSync } from "node:fs";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";

// Remote MCP servers Claude may use, per account, through the Claude API's MCP connector:
// Anthropic's servers call them by URL, so they must be reachable from the internet over
// https (a server running only on this computer can't be used).
//
// They are listed in mcp-servers.json in the project folder (git-ignored; see
// mcp-servers.example.json), keyed by the account label shown at the top left, or "*" for
// every account. Sign-in tokens stay in .env: an entry names the variable that holds one.

/** The beta that turns on the MCP connector. */
export const MCP_BETA = "mcp-client-2026-11-21";

const FILE = "mcp-servers.json";
const NAME = /^[A-Za-z0-9_-]{1,64}$/;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

type Entry = { name?: unknown; url?: unknown; tokenEnv?: unknown; tools?: unknown };

/** What a request needs for an account's MCP servers, or none when it has none. */
export type McpSetup = {
  servers: Anthropic.Beta.Messages.BetaRequestMCPServerURLDefinition[];
  toolsets: Anthropic.Beta.Messages.BetaMCPToolset[];
};

/** A mistake in mcp-servers.json, worded for the page. */
export class McpConfigError extends Error {}

/**
 * The MCP servers for an account: the "*" entries, then the account's own. Read on every
 * request, so an edit to the file applies to the next question. Throws McpConfigError
 * when the file can't be used, so a mistake is shown rather than silently ignored.
 */
export function mcpFor(accountLabel: string, dir = process.cwd(), env: Record<string, string | undefined> = process.env): McpSetup | null {
  let text: string;
  try {
    text = readFileSync(join(dir, FILE), "utf8");
  } catch {
    return null; // no file: no MCP servers
  }
  let config: unknown;
  try {
    config = JSON.parse(text);
  } catch {
    throw new McpConfigError(`${FILE} isn't valid JSON.`);
  }
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new McpConfigError(`${FILE} must be an object keyed by account name.`);
  }
  const byAccount = config as Record<string, unknown>;
  const entries = [...list(byAccount["*"], "*"), ...list(byAccount[accountLabel], accountLabel)];
  if (!entries.length) return null;

  const servers: McpSetup["servers"] = [];
  const toolsets: McpSetup["toolsets"] = [];
  for (const entry of entries) {
    const { name, url, tokenEnv, tools } = entry;
    if (typeof name !== "string" || !NAME.test(name)) {
      throw new McpConfigError(`${FILE}: each server needs a "name" of letters, digits, - or _.`);
    }
    if (servers.some((s) => s.name === name)) throw new McpConfigError(`${FILE}: the name "${name}" is used twice.`);
    if (typeof url !== "string" || !url.startsWith("https://")) {
      throw new McpConfigError(`${FILE}: "${name}" needs a "url" that starts with https://.`);
    }
    let token: string | undefined;
    if (tokenEnv !== undefined) {
      if (typeof tokenEnv !== "string" || !ENV_NAME.test(tokenEnv)) {
        throw new McpConfigError(`${FILE}: "${name}" has a "tokenEnv" that isn't a variable name.`);
      }
      token = env[tokenEnv]?.trim();
      if (!token) throw new McpConfigError(`The "${name}" MCP server needs a token: set ${tokenEnv} in .env, then restart the app.`);
    }
    if (tools !== undefined && (!Array.isArray(tools) || !tools.every((t) => typeof t === "string" && t))) {
      throw new McpConfigError(`${FILE}: "${name}" has a "tools" that isn't a list of tool names.`);
    }
    servers.push({ type: "url", name, url, ...(token ? { authorization_token: token } : {}) });
    // With a "tools" list, only those tools are turned on (for example, only the read-only ones).
    toolsets.push(
      Array.isArray(tools)
        ? {
            type: "mcp_toolset",
            mcp_server_name: name,
            default_config: { enabled: false },
            configs: Object.fromEntries((tools as string[]).map((t) => [t, { enabled: true }])),
          }
        : { type: "mcp_toolset", mcp_server_name: name },
    );
  }
  return { servers, toolsets };
}

function list(value: unknown, key: string): Entry[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((v) => v && typeof v === "object")) {
    throw new McpConfigError(`${FILE}: "${key}" must be a list of servers.`);
  }
  return value as Entry[];
}
