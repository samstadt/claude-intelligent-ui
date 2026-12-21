# Guide for coding agents

Claude Intelligent UI: a Next.js app where Claude answers in OpenUI Lang and the page renders the answer as interactive components. Read `README.md` first; it covers setup, how it works and the design rules.

## Where things are

- `src/lib/chat-handler.ts`: the `/api/chat` route. Builds the system prompt, calls Claude (`@anthropic-ai/sdk`, `client.beta.messages.stream`) and relays Claude's stream events. It adds web search and web fetch (`CLAUDE_WEB_TOOLS`), continues a turn that stops with `pause_turn`, and records each answer's usage.
- `src/lib/claude-stream.ts`: the page's stream adapter, turning Claude's events (text, and tool calls and results: web search, web fetch, their code steps and MCP) into the chat interface's events.
- `src/lib/usage.ts`: the per-account usage tally in the git-ignored `.local/usage.json`, with cost estimates from list prices (update `PRICES` when prices change); `/api/usage` serves it to the account menu (`src/app/account-badge.tsx`), with the account's budget from `CLAUDE_BUDGETS` (`src/lib/budget.ts`).
- `src/lib/mcp.ts`: per-account remote MCP servers from the git-ignored `mcp-servers.json` (see `mcp-servers.example.json`), sent through the MCP connector beta. Tokens come only from `.env`.
- `src/app/page.tsx`: the chat page and its starter prompts. The theme (Light / Dark / System, `src/app/theme-menu.tsx`) comes from OpenUI's `useThemeModePreference`; the shell's `data-theme` carries the mode, and the app's own controls use the `--app-*` colors in `globals.css`, set for both modes.
- `src/lib/library.ts` and `src/lib/components/`: the component library the model writes for; `src/lib/prompt-options.ts`: extra prompt rules.
- `src/generated/`: generated files. Don't edit them; run `npm run generate && npm run prompt`.
- `src/app/gallery/`: hand-written programs for every component and example (dev only).

## Rules

- Claude only. Don't add other model providers, their SDKs, or their wire formats.
- Model and effort come from `CLAUDE_MODEL` (default `claude-opus-5-5`) and `CLAUDE_EFFORT` (default `low`). Opus 5.5 always thinks: don't send a `thinking` setting, and don't end the conversation with an assistant turn (no prefill).
- Credentials: `ant auth login` (pick a profile with `ANTHROPIC_PROFILE`), or `ANTHROPIC_API_KEY` in `.env`. Never put a key in code or in the browser. `src/lib/account.ts` reads the accounts (`CLAUDE_ACCOUNTS`) and names the single-account label in the SDK's own credential order; the page names its pick in the `x-claude-account` header (`src/lib/account-choice.ts`), and the server accepts only listed accounts.
- Never commit `mcp-servers.json` or put an MCP token anywhere but `.env`.
- Keep component and `@function` names and argument order stable, or regenerate the prompt (see README, "For designers").
- Before finishing a change: `npm test`, `npm run typecheck` and `npm run build`.

## OpenUI

The components and the language come from [OpenUI](https://www.openui.com) by Thesys. Before changing a component or the prompt, read the OpenUI skill for coding agents: [thesysdev/skills](https://raw.githubusercontent.com/thesysdev/skills/refs/heads/main/skills/openui/SKILL.md).
