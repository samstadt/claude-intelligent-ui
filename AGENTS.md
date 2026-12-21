# Guide for coding agents

Claude Intelligent UI: a Next.js app where Claude answers in OpenUI Lang and the page renders the answer as interactive components. Read `README.md` first; it covers setup, how it works and the design rules.

## Where things are

- `src/lib/chat-handler.ts`: the `/api/chat` route. Builds the system prompt, calls Claude (`@anthropic-ai/sdk`, `client.beta.messages.stream`) and relays Claude's stream events unchanged.
- `src/lib/claude-stream.ts`: the page's stream adapter, turning Claude's events into the chat interface's events.
- `src/app/page.tsx`: the chat page and its starter prompts.
- `src/lib/library.ts` and `src/lib/components/`: the component library the model writes for; `src/lib/prompt-options.ts`: extra prompt rules.
- `src/generated/`: generated files. Don't edit them; run `npm run generate && npm run prompt`.
- `src/app/gallery/`: hand-written programs for every component and example (dev only).

## Rules

- Claude only. Don't add other model providers, their SDKs, or their wire formats.
- Model and effort come from `CLAUDE_MODEL` (default `claude-opus-5-5`) and `CLAUDE_EFFORT` (default `low`). Opus 5.5 always thinks: don't send a `thinking` setting, and don't end the conversation with an assistant turn (no prefill).
- Credentials: `ant auth login` (pick a profile with `ANTHROPIC_PROFILE`), or `ANTHROPIC_API_KEY` in `.env`. Never put a key in code or in the browser. `src/lib/account.ts` names the account for the header label; keep its order the same as the SDK's.
- Keep component and `@function` names and argument order stable, or regenerate the prompt (see README, "For designers").
- Before finishing a change: `npm test`, `npm run typecheck` and `npm run build`.

## OpenUI

The components and the language come from [OpenUI](https://www.openui.com) by Thesys. Before changing a component or the prompt, read the OpenUI skill for coding agents: [thesysdev/skills](https://raw.githubusercontent.com/thesysdev/skills/refs/heads/main/skills/openui/SKILL.md).
