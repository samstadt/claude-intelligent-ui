import { afterEach, describe, expect, it, vi } from "vitest";
import { accountFor, accounts } from "./account";

afterEach(() => vi.unstubAllEnvs());

describe("accounts", () => {
  it("reads Label=profile pairs in order, default first", () => {
    vi.stubEnv("CLAUDE_ACCOUNTS", " Personal = default , Work=work ");
    expect(accounts()).toEqual([
      { label: "Personal", profile: "default" },
      { label: "Work", profile: "work" },
    ]);
  });

  it("skips malformed entries, bad profile names and repeated labels", () => {
    vi.stubEnv("CLAUDE_ACCOUNTS", "Personal=default,NoProfile,=x,Bad=../etc,Personal=other,Work=work");
    expect(accounts().map((a) => a.label)).toEqual(["Personal", "Work"]);
  });

  it("falls back to one account using the SDK's own credentials when unset", () => {
    vi.stubEnv("CLAUDE_ACCOUNTS", "");
    vi.stubEnv("CLAUDE_ACCOUNT_LABEL", "Home");
    expect(accounts()).toEqual([{ label: "Home", profile: null }]);
  });
});

describe("accountFor", () => {
  it("returns the default when none is named, the match when listed, and null otherwise", () => {
    vi.stubEnv("CLAUDE_ACCOUNTS", "Personal=default,Work=work");
    expect(accountFor(null)?.label).toBe("Personal");
    expect(accountFor("Work")?.profile).toBe("work");
    expect(accountFor("work")).toBeNull();
    expect(accountFor("Admin")).toBeNull();
  });
});
