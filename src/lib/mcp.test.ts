import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { McpConfigError, mcpFor } from "./mcp";

function dirWith(config: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), "mcp-"));
  writeFileSync(join(dir, "mcp-servers.json"), typeof config === "string" ? config : JSON.stringify(config));
  return dir;
}

describe("mcpFor", () => {
  it("returns nothing without a file, or for an account with no servers", () => {
    expect(mcpFor("Work", mkdtempSync(join(tmpdir(), "mcp-")), {})).toBeNull();
    expect(mcpFor("Personal", dirWith({ Work: [{ name: "a", url: "https://a.example/mcp" }] }), {})).toBeNull();
  });

  it("combines the * servers with the account's own, token from the environment", () => {
    const dir = dirWith({
      "*": [{ name: "wiki", url: "https://wiki.example/mcp" }],
      Work: [{ name: "tracker", url: "https://tracker.example/mcp", tokenEnv: "TRACKER_TOKEN", tools: ["search"] }],
    });
    const setup = mcpFor("Work", dir, { TRACKER_TOKEN: "t0k" });
    expect(setup?.servers).toEqual([
      { type: "url", name: "wiki", url: "https://wiki.example/mcp" },
      { type: "url", name: "tracker", url: "https://tracker.example/mcp", authorization_token: "t0k" },
    ]);
    expect(setup?.toolsets).toEqual([
      { type: "mcp_toolset", mcp_server_name: "wiki" },
      { type: "mcp_toolset", mcp_server_name: "tracker", default_config: { enabled: false }, configs: { search: { enabled: true } } },
    ]);
  });

  it("explains mistakes instead of ignoring them", () => {
    const err = (config: unknown, env = {}) => {
      try {
        mcpFor("Work", dirWith(config), env);
      } catch (e) {
        expect(e).toBeInstanceOf(McpConfigError);
        return (e as Error).message;
      }
      return "no error";
    };
    expect(err("{ not json")).toMatch(/isn't valid JSON/);
    expect(err({ Work: [{ name: "a", url: "http://a.example" }] })).toMatch(/https:\/\//);
    expect(err({ Work: [{ name: "a b", url: "https://a.example" }] })).toMatch(/"name"/);
    expect(err({ "*": [{ name: "a", url: "https://a.example" }], Work: [{ name: "a", url: "https://b.example" }] })).toMatch(/used twice/);
    expect(err({ Work: [{ name: "a", url: "https://a.example", tokenEnv: "MISSING" }] })).toMatch(/set MISSING in \.env/);
    expect(err({ Work: { name: "a" } })).toMatch(/must be a list/);
  });
});
