# Claude Intelligent UI

Ask a question and get an interactive answer instead of text: a map with a route, photos, an itinerary you can edit, a calculator with sliders, a dashboard, a playable drum machine. **Claude** writes each answer in [OpenUI Lang](https://openui.com), and the page renders it as it streams.

![An answer to "I'm in San Francisco for a day, plan a sightseeing route for me": photos of the Golden Gate Bridge and Lombard Street, trip facts, and a map of the walking route with numbered stops](docs/screenshot.png)

<sub>Photos from Wikimedia Commons; map by [OpenFreeMap](https://openfreemap.org), data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.</sub>

This is a copy of [thesysdev/open-intelligent-ui](https://github.com/thesysdev/open-intelligent-ui) (MIT) with the model backend replaced by Claude's Messages API and its own look. The component library and the prompt come from the original; the Clash Royale and chess side demos, the other model backends and the benchmark are left out.

## What's in the demo

The model streams OpenUI Lang 1.0, and the app renders it with a library of primitives the model arranges itself: no layout is fixed in the components. The primitives and `@functions` come from the [`@openuidev/intelligent-ui-library`](https://www.npmjs.com/package/@openuidev/intelligent-ui-library) component library, and `src/lib/library.ts` extends it (`library.extend`) with what only this app can do: `SearchImage`, `Map` with `MapMarker`, and `@CopyToClipboard`. The components have light and dark tokens, but only `/gallery` (and `/preview`) switch to dark; the chat is light only:

- **Layout:** `Col`, `Row`, `Box` (background, radius, border, sizes, flex), `Grid`, `Card`, `Carousel` (a scrolling, snapping row), `Popover`, `Divider`, `Spacer`.
- **Text:** `Title`, `Text` (inline **bold**, *italic*, `code`, links), `Caption`, `Label`, `Badge`, `Link`, `List` and `ListItem` (bullets, numbers, a timeline), `Markdown`.
- **Inputs:** `Button`, `IconButton`, `Pressable`, `Input`, `TextArea`, `Select`, `SegmentedControl`, `Slider`, `Checkbox`, `RadioGroup`, `DatePicker`, `Timer` (a countdown), `Form`. Each input's first argument is its value, usually a `$variable` other statements read.
- **Media and data:** `SearchImage` (a photo the app finds for a query), `Image` (a given URL), `Icon` (lucide names), `Table` (cells may be components), `Chart` (bar, line, area, pie, donut, scatter), `Map` with `MapMarker` ([MapLibre GL](https://maplibre.org), category filter, expansion, a street route), and `YouTube`.
- **More text and play:** `Text` takes a list mixing strings and inline components; `Quote`, `Code` (with copy) and `Math` (KaTeX); `Flashcard` (flips) and `Celebration` (confetti when a condition turns true).
- **Drawing:** `Svg` with `G`, `Circle`, `Ellipse`, `Rect`, `Line`, `Path`, `Polyline`, `Polygon` and `SvgText`, whose attributes take expressions so state can move them; `HtmlView` runs an HTML page (a game, a canvas) in a sandboxed iframe.

- **Functions:** 59 generic `@functions` (from the component library) next to the 1.0 built-ins, so an answer can compute with its own state: lists (`@Append`, `@Remove`, `@Update`, `@Toggle`, `@Includes`, `@Range`, `@Chunk`, `@Shuffle`, ...), numbers (`@Pow`, `@Random`, `@Clamp`, `@Percent`, `@Allocate` for splits that add up to the cent, `@Payment` for loans, `@Convert` for units), text (`@Format`, `@Join`, `@Split`, `@Replace`, `@Capitalize`, `@Plural`, `@Duration`, `@Default`), colors (`@MixColor`), dates (`@Today`, `@FormatDate`, `@AddDays`, `@AddMonths`, `@DaysBetween`, `@MonthsBetween`, `@StartOf`) and data for dashboards (`@GroupBy`, `@Pivot`, `@Top`, `@Between`, `@Bucket`, `@Cumulative`, `@MovingAvg`, `@Change`, `@Histogram`, `@Stats`). A bad argument makes a call evaluate to null, as in 1.0.
- **Actions:** `@CopyToClipboard(text)`, for copying a shopping list or a split.

The dev-only page `/gallery` renders hand-written programs: a working answer for each of 16 example prompts (from the 7-speed bike to the arcade game), two dashboards over demo data, the prompt's worked examples, and programs that exercise every component.

## Get started

It runs on your own computer, and the answers are billed to **your own** Claude account: nothing is shared with whoever gave you this.

**What you need**

- **Node.js 24 or later.** Download the LTS installer from [nodejs.org](https://nodejs.org) (Mac or Windows), or on a Mac with Homebrew: `brew install node`.
- **A Claude Console account with credits.** This is the Claude developer platform at [platform.claude.com](https://platform.claude.com), separate from a claude.ai chat subscription. Sign up there and add credits under Billing.

The steps below are for a Mac; on Windows, follow [On Windows](#on-windows) instead.

**1. Get the code.** With git:

```bash
git clone https://github.com/samstadt/claude-intelligent-ui.git
cd claude-intelligent-ui
```

Without git: on the GitHub page, choose **Code → Download ZIP**, unzip it, and open a terminal in that folder.

**2. Install it** (a minute or two):

```bash
npm install
```

**3. Sign in to Claude, once.** Install Anthropic's `ant` command (this uses [Homebrew](https://brew.sh)) and sign in; a browser tab opens where you approve it.

```bash
brew install anthropics/tap/ant
```

```bash
ant auth login
```

Without Homebrew, install `ant` with the [CLI quickstart](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart). Or skip `ant` entirely: create an API key in the Console under API keys, copy `.env.example` to a file named `.env`, and put the key after `ANTHROPIC_API_KEY=` (remove the `#` in front of it).

**4. Start it:**

```bash
npm run dev
```

Open http://localhost:3000 and try a starter, or ask: `I'm in San Francisco for a day, plan a sightseeing route for me`. Stop it with Ctrl+C in the terminal; start it again with `npm run dev`.

It only answers on your own computer: other people on your network can't open it and spend your credits.

### On Windows

Use **PowerShell** (Start menu → PowerShell). Paste each command and press Enter.

**1. Install Node.js** (and git, if you want it). Either download the LTS **Windows Installer (.msi)** from [nodejs.org](https://nodejs.org) and run it, or:

```powershell
winget install OpenJS.NodeJS.LTS
```

```powershell
winget install Git.Git
```

Close PowerShell and open a new one afterwards, so it finds `node`, `npm` and `git`.

**2. Get the code.** With git:

```powershell
git clone https://github.com/samstadt/claude-intelligent-ui.git
```

```powershell
cd claude-intelligent-ui
```

Without git: on the GitHub page, choose **Code → Download ZIP**, right-click the ZIP and choose **Extract All**, then open the extracted folder in File Explorer, click the address bar, type `powershell` and press Enter.

**3. Install it:**

```powershell
npm install
```

If PowerShell says "running scripts is disabled on this system", type `npm.cmd` instead of `npm` in every command (for example `npm.cmd install`), or run this once and open a new PowerShell:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

**4. Sign in to Claude.** The simplest way on Windows is an API key. In the [Claude Console](https://platform.claude.com), go to API keys and create one. Then make your settings file and open it in Notepad:

```powershell
Copy-Item .env.example .env
```

```powershell
notepad .env
```

Find the line `# ANTHROPIC_API_KEY=sk-ant-...`, delete the `# ` at its start, replace `sk-ant-...` with your key, and save. The key stays in that file on your computer; don't share the file. (Or install Anthropic's `ant` command with the [CLI quickstart](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart) and run `ant auth login`, as on a Mac.)

**5. Start it:**

```powershell
npm run dev
```

Open http://localhost:3000 in your browser. To stop it, press Ctrl+C in PowerShell (answer `Y` if it asks "Terminate batch job?"); start it again with `npm run dev` from the same folder.

### Costs, speed and problems

**What it costs.** Most answers are 3 to 5 US cents; a whole game like the drum lab is about 10. The first question after a break of more than five minutes costs about 8 cents more, because the app's instructions to Claude are sent again in full instead of read from the cache. Using an answer (sliders, checkboxes, the drum machine) costs nothing; only asking Claude does. An answer that searches the web costs more: about 10 to 15 cents for a news question (see [Web search and web fetch](#web-search-and-web-fetch)). The account menu at the top left shows what each account has used (see [Usage](#usage)). To cap spending, set a monthly limit in the Console.

**How long it takes.** Text usually starts within a second, and most answers finish in 12 to 20 seconds; the drum lab takes about 40.

**If something goes wrong**

| You see | Do this |
| --- | --- |
| "Claude: no credentials found" or "no valid credentials" | Run `ant auth login`, or check the key in `.env` (no `#` in front, no spaces or quotes around it). Then stop the app and run `npm run dev` again. |
| "credit balance is too low" | Add credits under Billing in the Console. |
| Signing in says "Your company manages Console access" | Your company controls Console sign-in for your work email; ask its IT administrator to add you. See [Using a work account](#using-a-work-account). |
| `npm install` complains about the Node version | Install Node 24 or later, then run `npm install` again. |
| "Port 3000 is in use" | Run `npx next dev -H 127.0.0.1 -p 3001` and open http://localhost:3001. |
| "running scripts is disabled on this system" (Windows) | Type `npm.cmd` in place of `npm`, or see step 3 of [On Windows](#on-windows). |
| `node`, `npm` or `git` "is not recognized" (Windows) | Close PowerShell and open a new one after installing; if it still fails, run the Node.js installer again. |
| A photo stays blank | Wikimedia, where photos come from, sometimes refuses requests. Nothing to fix on your side. |

## Using it

- **Ask.** Type a question, or click one of the eight starters under the box ("Plan a dinner menu", "Jam in a drum lab", ...). The answer draws itself as Claude writes it.
- **Use the answer.** Answers are working pages, not text: change the guest count and the shopping list rescales, tick off stops or ingredients, drag a slider, switch a chart between revenue and units, play the drum machine. None of that calls Claude again, so it's instant and free.
- **Follow up.** Press a button an answer offers (such as "Give me a timeline for the evening") or type a reply. Claude sees what you changed on the page, so a timeline for a dinner you changed to 7 guests is for 7 guests.
- **Ask about now.** Claude searches the web for questions that need current information, such as the news, prices or a recent release, and links each source to the article it came from. The searches show under **Behind the scenes** above the answer.
- **Light or dark.** The button at the top right picks Light, Dark or System (the default, which follows your computer's setting). The choice is kept in this browser.
- **Come back later.** Conversations are kept in this browser; open them from the clock icon in the sidebar, or start a new one with the pencil icon. Clearing the browser's site data deletes them.
- **Share it** by sending people this repository, not your running copy: each person runs it with their own Claude account. A copy on a network would let anyone who can reach it spend your credits (see "Before deploying it").

## Settings

Optional, in `.env` (copy `.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | none | Not needed after `ant auth login`. Server-side only. |
| `ANTHROPIC_PROFILE` | the active `ant` profile | Which `ant auth login` profile to use (see Using a work account). |
| `CLAUDE_ACCOUNTS` | none | Several accounts to pick from at the top left, as `Label=profile` pairs: `Personal=default,Work=work`. The first is the default. See Switching accounts. |
| `CLAUDE_ACCOUNT_LABEL` | worked out from the above | With one account, the name shown at the top left of the chat, such as `Personal`. |
| `CLAUDE_MODEL` | `claude-opus-5-5` | The Claude model that writes answers. Opus 5.5 gives the best answers; Sonnet 5.5 (`claude-sonnet-5-5`) is cheaper. Refusal fallbacks are used only on Opus 5.5 and 5, Sonnet 5.5 and Fable 5.1 and 5.2; effort is left out for models that don't accept it. |
| `CLAUDE_EFFORT` | `low` | `low`, `medium`, `high`, `xhigh` or `max`. Low starts drawing soonest. |
| `CLAUDE_BUDGETS` | none | Spending budgets per account, as `Label=amount/period` pairs: `Personal=20/week,Work=50/month`. See Budgets. |
| `CLAUDE_WEB_TOOLS` | `on` | `off` turns web search and web fetch off (see Web search and web fetch). |
| `ALLOWED_ORIGINS` | none | Extra origins allowed to call `/api/chat`, comma-separated. |

### Using a work account

The app needs **Claude API** access, billed to a **Claude Console organization** ([platform.claude.com](https://platform.claude.com)). A company's Claude chat plan (claude.ai, or a Claude Code login tied to it) can't be used: those plans cover Anthropic's own apps, and Anthropic doesn't allow other apps to sign in with them. If your company is on a claude.ai Team plan, an owner may be able to claim the plan's monthly API credits for a Console organization.

**1. Get access.** Either way works:

- **Sign-in (no key):** your company adds your work email to its Console organization. You then sign in as in step 2.
- **API key:** someone creates a key for you in the company's Console. Skip to step 3 and use `ANTHROPIC_API_KEY` in place of `ANTHROPIC_PROFILE`.

If signing in shows **"Your company manages Console access. Ask your IT administrator to add you."**, your company has claimed its email domain in the Console, and only its administrator can let you in. Nothing on your computer changes, and your other sign-ins keep working. A message you could send them:

> Could you add me to our Claude Console organization at platform.claude.com, with API access in a workspace I can use? I'd like to use the Claude API from a tool on my computer, signing in with Anthropic's `ant` CLI. (Or, if you'd rather, an API key works too.)

**2. Sign in under its own profile.** Keep your personal sign-in as it is and add the work one next to it:

```bash
ant auth login --profile work
```

In the browser tab, sign in with your **work** email (if it signs you in as your personal account, sign out in that tab or use a private window), and pick the company's organization and workspace. Check that it answers; listing the models is free:

```bash
ANTHROPIC_PROFILE=work ant models list
```

**3. Add it to the app.** To keep both and switch in the app, list them in `.env`, default first:

```bash
CLAUDE_ACCOUNTS=Personal=default,Work=work
```

(`default` is the profile your first `ant auth login` made; `ant auth status` shows your profiles.) With a key from your company instead, there is no profile to list: use it on its own, with `ANTHROPIC_API_KEY=<the key>` and `CLAUDE_ACCOUNT_LABEL=Work`, and the menu isn't shown.

**4. Restart the app** (Ctrl+C, then `npm run dev`). The top left now shows a menu, **Personal ▾**; pick **Work** there.

### Switching accounts

The top left of the chat shows which Claude account answers are billed to. With `CLAUDE_ACCOUNTS` set it is a menu: pick an account and every question from then on goes to it, until you pick another. This browser remembers the choice. Answers already on the page stay as they are, and a conversation can move between accounts.

![The account menu at the top left of the chat, next to the app's logo, showing "Personal" with a dot and a down arrow](docs/account-menu.png)

Click it to choose another account from your list. The tick marks the one in use, and below the list is what that account has used (see [Usage](#usage)):

![The account menu open, headed "Answers billed to", listing Personal with a tick and Work below it, then Personal's daily budget bar (on track, $0.47 of $1) and a table of Personal's usage for today, 7 days, 30 days and all time: questions, searches, fetches and estimated cost](docs/account-menu-open.png)

The arrow keys, Enter and Escape work too.

- An account whose sign-in is missing or has expired answers with "the Work account isn't signed in on this computer", naming the command to fix it (`ant auth login --profile work`). The others keep working.
- Only accounts listed in `.env` can be picked, and the profile names stay on the server.
- Each answer's line in the server log starts with the account it used.
- Prompt caching is kept per account, so the first question after switching costs the full prompt again (a few cents).

Without `CLAUDE_ACCOUNTS` there is one account, shown as a label: `API key`, `Profile: <name>` for an `ant` sign-in (pick one with `ANTHROPIC_PROFILE`), or your own `CLAUDE_ACCOUNT_LABEL`. Without a named profile the app uses whichever one `ant` last made active, which can change when you sign in to another, so name it. An `ANTHROPIC_API_KEY` takes priority over `ANTHROPIC_PROFILE`, but not over the profiles in `CLAUDE_ACCOUNTS`.

If you also use Claude Code: when it warns that its own login is about to expire or has ended, run `/login` in Claude Code before going on. Otherwise Claude Code can switch to an `ant` sign-in without asking, which sends the conversation to that Console organization and bills it there.

### Web search and web fetch

Claude can search the web and read pages while it answers, so "What are the major news stories today?" gets today's headlines instead of a list of news sites. Both tools run on Anthropic's servers; nothing extra runs on your computer.

- **When it searches:** only when a question needs current or changing information: news, prices, schedules, recent releases. Questions about stable knowledge ("plan a dinner menu") don't search.
- **Sources:** each source name in the answer is a link to the article or page it came from, taken from the search results (Claude is told never to make up an address). Each search, page fetch and filtering step shows under **Behind the scenes**; click a step to see the search terms and the results it found.
- **Which pages it reads:** only addresses you gave it or that a search returned. When it tries another address, that step shows as **failed** with "url not in prior context". That's expected, and the answer goes on without it.
- **Limits per answer:** up to 8 searches and 5 page reads, and at most about 20,000 tokens from any one page.
- **Today's date:** every request tells Claude the date and your computer's time zone, so it searches for "world news December 21 2026" rather than "news today" (which finds old archive pages). Searches also get your time zone, so results lean local; no city or other location is sent.
- **Sites that refuse:** many news sites refuse automated page reads. Claude then works from the text that comes with the search results, and such a step shows as failed under Behind the scenes.
- **Cost:** a search is $10 per 1,000 ($0.01 each), plus the tokens of what Claude reads; fetching a page costs only those tokens. Search results are filtered by code that Anthropic runs at no extra charge. A news question with a few searches and page reads comes to about 10 to 15 cents.
- **Follow-ups:** only the text of earlier answers is sent with the next question, so Claude searches again when it needs fresh results.
- **Turn them off** with `CLAUDE_WEB_TOOLS=off` in `.env`, then restart the app. A company's Console admin can also turn web search or web fetch off for its organization. That account then answers without the tool (the server log says so once), and the other accounts keep it.
- **Older models:** models before Claude 4.6 (such as `claude-haiku-4-5`) search without the filtering step, so their searches put more text in front of Claude and cost more tokens.

### Usage

Click the account name at the top left to see what the account has used through this app: questions, web searches, page fetches and an estimated cost, for today, the last 7 and 30 days and all time, plus today's tokens. With a budget set, a bar above the table shows how spending is going (see [Budgets](#budgets)).

- **Where it's kept:** in `.local/usage.json` in the project folder, on your computer only (git ignores it). Delete the file to start over.
- **Per account:** each account in the menu has its own tally, by the name shown in the menu.
- **What it counts:** only answers from this app, and only answers that finished. Claude Code, other apps and failed questions on the same account aren't counted.
- **The cost is an estimate:** from token counts and list prices, including the cheaper price for tokens read from the cache. The Claude Console's Usage and Cost pages show the real bill. A model without a known price shows a `+` after the cost.
- **Server log:** each answer's line also names the account, and ends with its searches and fetches when there were any.

### Budgets

Give an account a budget and the menu shows a bar for it above the usage table: what the account has spent in this period, a marker for how far through the period it is, and a line saying how the pace looks ("On track. You should reach Monday's reset with room to spare." or "At this pace you'll pass it on Thursday, before Monday's reset.").

```
CLAUDE_BUDGETS=Personal=20/week,Work=50/month
```

- **Format:** `Label=amount/period` pairs, comma-separated. The label is the name in the account menu, the amount is US dollars, and the period is `day`, `week` or `month`. `*=10/week` sets a budget for every account that has no budget of its own. Restart the app after changing `.env`.
- **Periods:** a day ends at midnight, a week runs Monday to Sunday, and a month is the calendar month, all in your computer's time zone.
- **Pace:** the line compares spending with how much of the period has gone by. It waits until a tenth of the period has passed before judging the pace, since one answer early on would swing it. The bar turns saffron when the pace would pass the budget, and red once it has.
- **It only watches:** nothing stops at the budget. To cap what an account can really spend, set a spend limit in the Claude Console.
- **Same numbers as the table:** the budget uses this app's own estimates, so it leaves out Claude Code and other apps on the same account.
- A budget entry the app can't read shows in red in the menu, so a typo doesn't go unnoticed.

### Connecting tools (MCP servers)

Claude can use tools from remote MCP servers while it answers: searching a wiki, looking up an issue in a tracker, and so on. Each account gets its own list, so a work tool is only used when **Work** is picked. The connection goes through the Claude API's MCP connector, which is in beta: Anthropic's servers call the MCP server by its URL, so it must be reachable from the internet over `https://`. A server that runs only on your computer can't be used this way.

1. Copy the example, which is a file that stays on your computer (`mcp-servers.json` is git-ignored):

   ```bash
   cp mcp-servers.example.json mcp-servers.json
   ```

2. List the servers under the account name shown at the top left, or under `"*"` for every account:

   ```json
   {
     "*": [
       { "name": "deepwiki", "url": "https://mcp.deepwiki.com/mcp" }
     ],
     "Work": [
       {
         "name": "tracker",
         "url": "https://mcp.example.com/mcp",
         "tokenEnv": "WORK_TRACKER_TOKEN",
         "tools": ["search", "get_issue"]
       }
     ]
   }
   ```

   - `name`: your short name for the server (letters, digits, `-`, `_`).
   - `url`: the server's address from its documentation.
   - `tokenEnv` (optional): for a server that needs a sign-in, the name of a variable in `.env` that holds its access token, such as `WORK_TRACKER_TOKEN=...`. The token never goes in this file. Restart the app after changing `.env`.
   - `tools` (optional): turn on only these tools. Without it, every tool the server offers is on. List only the read-only ones if Claude shouldn't change anything.

3. Ask something the tool can answer, such as "Using DeepWiki, what is the anthropics/anthropic-sdk-typescript repo for?" Changes to `mcp-servers.json` apply from the next question, with no restart.

Each call shows under **Behind the scenes** above the answer. Click it to see what Claude sent and what came back:

![The Behind the scenes panel open above an answer, showing a call to deepwiki's ask wiki question tool with its input and the text it returned](docs/mcp-tool-call.png)

Good to know:

- **Tokens:** many servers sign in with OAuth. The access token is yours to get and to renew when it expires: `npx @modelcontextprotocol/inspector` can walk you through the sign-in (see Anthropic's MCP connector guide). A company server may need your IT team's approval first.
- **Your data:** what the tool returns is sent to Claude on the account you picked, and is kept under Anthropic's standard retention policy. The MCP connector isn't covered by zero data retention. Connect only servers you trust, since what a tool returns can try to steer Claude.
- **Company settings:** an organization admin can turn the MCP connector off in the Claude Console. Questions on that account then fail with an error that names `organization_mcp_servers_disabled`.
- **Speed:** an answer that uses a tool starts after the tool replies, and its text tends to arrive all at once instead of streaming in.
- **Follow-ups:** only the text of earlier answers is sent with the next question, so Claude calls a tool again when it needs the data again.
- **Mistakes in the file:** a bad entry, or a missing token, is shown in the chat as the error for the next question, instead of being skipped.
- **Server log:** for an account with MCP servers, each answer's line ends with how many calls it made (`MCP calls 1`).

## How it works

- **Generation.** `/api/chat` (`src/lib/chat-handler.ts`) builds the full OpenUI 1.0 system prompt from the library spec and prompt options (`generateSystemPrompt`) and streams a Claude response with `client.beta.messages.stream`. Thinking is adaptive (always on for Opus 5.5) at the effort in `CLAUDE_EFFORT`; output is capped at 32,000 tokens.
- **Streaming.** The route relays Claude's stream events (`message_start`, `content_block_start`, `content_block_delta`, `message_delta`, `message_stop`, `error`) as server-sent events. The page reads them with its own small adapter, `claudeStreamAdapter` in `src/lib/claude-stream.ts`, which shows the answer's text and lists tool calls (web search, web fetch, their code steps, MCP) under Behind the scenes; thinking is never displayed.
- **Web tools.** Requests include `web_search_20260318` and `web_fetch_20260318`, which filter results with code on Anthropic's side (dynamic filtering). A long tool turn can stop with `pause_turn`; the server then sends what Claude wrote so far back as an assistant turn and relays the continuation in the same stream, up to 3 times. An answer cut off at the token cap, or declined, ends with a message in the chat. Messages go to the server in the chat interface's own format, and the server keeps only user and assistant text.
- **Server log and usage.** Each answer logs one line: the account, the model, the stop reason, seconds to the first text and to the end, token counts including cache reads and writes, and web searches and fetches. The same numbers go into the usage tally (`src/lib/usage.ts`).
- **Caching.** The system prompt is about 15,000 tokens and the same on every request, so it carries a cache breakpoint; automatic caching covers the growing conversation. Later turns read both from the cache.
- **Refusals.** Requests opt into server-side fallbacks (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`): if a safety classifier declines, the API reruns the request on a suitable model in the same stream. If every model declines, the page shows "Claude declined this request."
- **No correction step.** The original ran answers through OpenUI Gateway, which corrected generated OpenUI Lang; here Claude's output is rendered as written. `src/lib/prompt-options.ts` adds rules for mistakes Claude was seen making, such as reading a field with `rows[$metric]`, which OpenUI Lang doesn't support.
- **State.** Inputs bind to `$variables` (`Slider($price, 0, 100)`), and any statement that reads them updates as the user interacts, with no further call to Claude. Buttons and `Pressable` run `@Set`, `@Reset`, `@ToAssistant`, `@OpenUrl` and `@CopyToClipboard` steps.
- **Photos.** `SearchImage` asks `/api/wiki` for the lead photo of the Wikipedia article titled like the query, then `/api/image-search` for Wikipedia and Wikimedia Commons results.
- **Map data.** `/api/street-route` caches street geometry from the public OSRM demo server's driving profile (a road overview, and a demo server not meant for heavy use).
- **Threads** are kept in the browser's localStorage (`src/lib/chat-storage.tsx`).

## Before deploying it

`npm run dev` and `npm start` listen only on your own computer (`-H 127.0.0.1` in `package.json`). To serve other people you would remove that, and then the routes have no sign-in: `/api/chat` only checks the request's `Origin` header, which a script can set to anything, so anyone who can reach it could spend your Claude credits. The photo and map routes (`/api/wiki`, `/api/image-search`, `/api/street-route`) accept only requests from the app's own pages, by the same kind of header check, so they also need that protection. Add sign-in and per-person rate limits, and set a spend limit in the Console, first.

## For designers

`npm install && npm run dev`, then open http://localhost:3000/gallery. It needs no API key: every example and component renders from hand-written programs, with Light and Dark at the top right. Check phone width too.

- **Components** come from `@openuidev/intelligent-ui-library`, styled there. The app's own are in `src/lib/components/` (`search-image.tsx`, styled by `components.css`, and `map/`).
- **Brand.** The mark is a speech bubble with a slider in it: the answer comes back as something you can use. Colors: green `#123C2F`, cream `#FBF5E9`, saffron `#F2A93B`, sand `#E7DCC6`.
  - `public/mark.svg` is the mark. It is the sidebar logo, the "Working" indicator and the loading spinner. `src/app/icon.svg` (the browser-tab icon) is a copy; keep the two the same.
  - `public/welcome.svg` is the welcome-screen illustration.
  - `src/app/apple-icon.tsx` and `src/app/opengraph-image.tsx` generate the home-screen icon and the link-preview image as PNGs at build time; both read the SVGs above through `src/app/brand.tsx`, so editing the SVGs updates them.
  - The chat package draws its own mascot in the "Working" row and the loading spinner, with no option to replace it; `src/app/globals.css` hides it and shows `mark.svg` instead.
  - `brand-options/a-tiles/` keeps the first look (three tiles in ink, coral and periwinkle). Its `README.md` says how to switch back.
- **Tokens** (colors, type, radii, spacing) are in `src/lib/components/theme.css`, with the dark set under `[data-theme="dark"]`. The light set is also declared on `.chat-shell`: otherwise a computer in dark mode would hand the light-only chat dark-mode values (the map's route line turned white). The chat shell around answers is styled in `src/app/globals.css`.
- **`/gallery`** is the design surface: "Working tools" holds the 16 examples and two dashboards, "Components" one program per component.

How anything looks can change freely. What the model writes must keep working, so keep these as they are, or regenerate the prompt (`npm run generate && npm run prompt`) and tell whoever owns it:

- component and `@function` names, the order of their arguments, and option values such as Button's `"solid" | "outline" | "soft" | "ghost"`;
- the color names a model can use: `ink`, `muted`, `faint`, `surface`, `info`, `success`, `warning`, `danger`, `purple`, `pink`, `chart1` to `chart6`.

## Checks

```bash
npm run generate && npm run prompt   # after changing a component schema, a function or the prompt options
npm test
npm run typecheck
npm run build
```

## License

[MIT](LICENSE), as the original.
