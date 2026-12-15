<p align="center">
  <img src="web/public/mark.svg" width="60" alt="">
</p>

<h1 align="center">Open Sales Researcher</h1>

<p align="center">
  <strong>Which accounts are worth a conversation this week?</strong><br>
  A local research workspace for founders and small B2B sales teams.
</p>

<p align="center">
  <strong><a href="https://darkzogx.github.io/open-sales-researcher/">Try the live demo ↗</a></strong> ·
  <a href="#quick-start">Run locally</a> ·
  <a href="#product-tour">Product tour</a> ·
  <a href="#research-your-own-accounts">Import accounts</a> ·
  <a href="#cli">CLI</a> ·
  <a href="#data-and-privacy">Privacy</a> ·
  <a href="#development">Development</a>
</p>

Import a list of companies and tell Open Sales Researcher what you sell. It checks company websites for recent announcements, shows the passage behind each opportunity and helps you decide who to contact, who to watch and what to ask. Research and draft templates work **without an API key**.

Choose **Take a tour** in the demo to explore fictional accounts without installing anything or signing in. Try another seller profile, save a shortlist or download a CSV. Choose **Reset demo** to start over.

<p align="center">
  <a href="docs/account-review.png"><img src="docs/account-review.png" width="100%" alt="Cloud migration account review with Northstar Labs selected, the engineering announcement, a watch match and a question for the Head of Platform"></a>
</p>

## Quick start

To research real websites, import your own accounts or schedule weekly checks, run the app locally. Install [Node.js](https://nodejs.org/) **24 or newer** with npm. The app uses Node’s built-in SQLite support.

```sh
git clone https://github.com/darkzOGx/open-sales-researcher.git
cd open-sales-researcher
npm ci
npm run build
npm start
```

Open [127.0.0.1:4317](http://127.0.0.1:4317) on the same computer. Leave the terminal running. Press `Ctrl+C` to stop the server.

## Product tour

Follow along in the [live demo](https://darkzogx.github.io/open-sales-researcher/) or choose **Demo data** in the local app. Both versions include the same 12 fictional companies and two December 2026 reviews. The local version also works offline. Select a screenshot to see it at full size.

### What changed at Northstar Labs?

The December 7 check found a November 18 update saying Northstar ran 40 services on Amazon ECS. On December 12, the team published a plan to move those services to Kubernetes, with the first cutover in February. The December 14 check moved Northstar from **Watch** to **Pursue** for a seller who helps with cloud migrations.

<p align="center">
  <a href="docs/sources.png"><img src="docs/sources.png" width="49%" alt="Sources shows the December 12 engineering post, the captured passage and the December 14 check"></a>
  <a href="docs/history.png"><img src="docs/history.png" width="49%" alt="History compares the earlier ECS description with the new Kubernetes migration plan"></a>
</p>

**Sources** separates the date the company published a statement from the date the app found it. **History** evaluates earlier checks against the current seller profile. The February milestone gives you a reason to ask how the team will choose the first services to move. Budget and interest in outside help are still open questions.

Try it yourself. Open **Northstar Labs** under **Cloud migration**, select the engineering blog citation, then open **History**. Use the date menu to visit the read-only **Dec 7, 2026** review. Select **Return to latest** to continue.

### What if you sell payroll services?

Switch the seller profile to **Global payroll**. The same research puts Northstar back on **Watch** and brings **Fieldwork** to the top. Its first hires in Spain and Portugal give the Head of People a specific deadline.

<p align="center">
  <a href="docs/mobile-list.png"><img src="docs/mobile-list.png" width="32%" alt="Narrow account list with Fieldwork and Loomline first under Global payroll"></a>
  <a href="docs/mobile-payroll.png"><img src="docs/mobile-payroll.png" width="32%" alt="Fieldwork brief with the hiring announcement and a question for the Head of People"></a>
  <a href="docs/mobile-draft.png"><img src="docs/mobile-draft.png" width="32%" alt="Editable outreach draft beside the source quotation with a Copy draft button"></a>
</p>

**Draft outreach** suggests a question tied to the announcement. Edit and copy the message before closing the dialog. Edits are temporary and the app never sends messages.

## Research your own accounts

1. **Describe the sale.** Open the profile menu and select **New profile**. Enter your offer and the buyer’s role. Add phrases a company might use, such as `data center exit` or `first employees`. Exclude poor fits with phrases such as `paused new vendor evaluations`. Each list accepts up to 20 phrases of up to 80 characters each. The phrases drive matching, so include the wording you expect to see.
2. **Preview a list.** Choose **Import accounts**. Paste domains or upload a text file or CSV. Review the new, duplicate and invalid entries before any sites are contacted.
3. **Start research.** Confirm the import to queue the websites. Open **My accounts** to review results. Demo companies stay separate. Switching profiles reuses the evidence already collected.

<p align="center">
  <a href="docs/profile.png"><img src="docs/profile.png" width="46%" alt="Cloud migration seller profile with buyer, offer, four signal phrases and two exclusions"></a>
  <a href="docs/import-preview.png"><img src="docs/import-preview.png" width="46%" alt="Import preview keeps two domains, groups two duplicates and flags localhost as invalid"></a>
</p>

<details>
<summary>Try the import preview with a sample CSV</summary>

Save this as `companies.csv` or paste it into the import dialog.

```csv
website
linear.app
www.linear.app/careers
stripe.com
https://stripe.com/news
localhost
```

In an empty workspace this produces **2 new, 2 duplicates and 1 invalid**. Close the preview to stop here. **Start research** will contact the two public sites.

- Use a `domain` or `website` column for a CSV with multiple fields. Only the website column is used.
- A leading `www.`, paths and queries are removed. Each check starts at the HTTPS homepage. Local hosts, IP addresses and reserved example domains are rejected.
- The web import accepts up to 500 KB and 1,000 entries, with at most 100 new accounts per import and 300 live accounts in the workspace.

</details>

## Reading a recommendation

| Priority | What the rules found | What to do next |
| --- | --- | --- |
| **Pursue** | The company recently described an action that matches a tracked phrase. | Check the quote and ask which decisions are still open. |
| **Watch** | No timely match surfaced, or you chose to wait for a specific event. | Name the change that would make a conversation worthwhile. |
| **Verify** | A date, project owner or source is unclear. The check may be incomplete or two updates may conflict. | Inspect the source and check coverage before acting. |
| **Skip** | A company statement matches an exclusion. | Review the exclusion if the company changes direction. |

The rules look for a tracked phrase and an action together in an English-language company statement. A positive recommendation requires a publication date within the last **90 days**. The rules check who is taking the action, look for negation and give explicit exclusions priority. An undated statement can still trigger an exclusion.

Use the priority menu to record your own decision. Choose **Automatic** to return to the rules. Manually choosing **Pursue** alone cannot unlock a draft.

## Weekly review

- **Shortlist** holds the accounts you bookmark, whatever their priority. Add context under **Notes**. Bookmarks, notes, watches and manual priorities are specific to the current seller profile.
- **Set watch** puts an account on hold. A later check can reopen it when a new company statement describes an action involving the exact phrase. The statement must pass the exclusion rules and be dated on or after the most recent check available when you set or changed the watch.
- **Refresh** in **My accounts** lets you choose **Refresh now** or **Enable weekly refresh** for all imported sites. Weekly checks are off by default. Once enabled, they run every seven days while the server is running and catch up once after downtime. Disable them from the same menu. Removing the final account clears the schedule.
- **Changes** surfaces new opportunities, new evidence, priority changes and matched watches. Choose **Mark reviewed** in the account menu to clear an item. Repeat checks can also clear a change. Use **History** to look back.
- **Export CSV** downloads the current view with its search, filters and sort order. Review the file before sharing it. It includes seller notes, watch phrases and any available outreach drafts.

## Research coverage

| Stage | What happens | Where coverage can fall short |
| --- | --- | --- |
| Discovery | The reader starts at the homepage and follows selected links on the company domain and known subdomains, including engineering, news and careers. | Unlinked posts, external job boards and content rendered only by JavaScript may be missed. |
| Retrieval | It checks public HTTPS addresses, redirects and robots rules. Each company gets up to six pages, 16 requests including redirects and policy checks, and a 20-second deadline. | A refusal, timeout or rate limit can leave only part of the site readable. |
| Evidence | Each page contributes up to 16 passages of up to 500 characters. Linked pages need an unambiguous publication date to support a timely opportunity. | An undated homepage or a page with conflicting dates cannot establish recency. |
| Comparison | The app compares normalized excerpts against saved checks. | Rewritten announcements can appear new. Similar wording and synonyms can escape exact phrase matching. |

The web queue checks up to three sites at once and resumes after restart. A quiet review only describes the pages the app could read.

## CLI

Run these commands from the project root after building. The CLI and browser share the same database by default.

```sh
# Offline
node dist/index.js --help
node dist/index.js --profiles
node dist/index.js --demo --profile cloud
node dist/index.js --demo fieldwork.example --profile payroll

# Live website requests
node dist/index.js linear.app --verbose
node dist/index.js -i
node dist/index.js --input companies.csv --profile cloud --out output
```

Use `--profiles` to find a custom profile ID. Interactive mode accepts comma-separated domains or one domain per line. Submit an empty line to finish. The CLI starts live checks immediately for real domains and CSV input.

### Reports and exports

Each run gets a fresh directory. A single-account assistant run produces this layout.

```text
output/
└── <timestamp>-<unique-id>/
    ├── shortlist.csv
    └── northstar.example/
        ├── data.json
        ├── dossier.md
        └── analysis.json
```

| File | Contents |
| --- | --- |
| `shortlist.csv` | Accounts in this run marked **Pursue** or bookmarked. The browser’s **Shortlist** shows bookmarks only. |
| `data.json` | The seller profile, decision, evidence, check history and review state for one account. |
| `dossier.md` | A readable brief with the reason, available source, uncertainties, next question and any eligible draft. |
| `analysis.json` | Optional editable template produced by `--assistant` for an eligible account. |

<details>
<summary>Use a writing assistant or edit a draft by hand</summary>

Generate a template from the fictional Northstar Labs account.

```sh
node dist/index.js --demo northstar.example --assistant
```

Keep `analysis.json` beside the original `data.json`. Edit only `question` and `draft`. Preserve `binding` and `quote`. Write a question of 8–350 characters ending in a question mark and a draft of 12–1,200 characters. Omit links, email addresses and unsupported figures.

Use the file path printed by the command in place of the example below.

```sh
node dist/index.js --analysis "path/to/analysis.json"
```

The CLI checks the original source, passage and seller profile and writes a new report without another website request. If a newer check exists, it warns you before using the retained one. For a live account, keep the original database available. If the check has been removed, the profile changed or the account no longer qualifies for a draft, generate a fresh template.

</details>

## Data and privacy

The **public demo** runs in the browser. It uses session storage for your profile and reviews when available. It has no account database, website crawler or AI service behind it. Downloaded CSVs remain on your device after a reset.

The **local app** is for a single user. It listens on `127.0.0.1` and has no sign-in or hosted team sync. Keep it on a trusted computer. Anyone with access to the local workspace or exported files can read their contents.

- **On disk.** SQLite stores profiles, reviews, the research queue and up to 12 recent checks per domain. It preserves the last usable check through extended failures. Removing an account deletes its evidence and reviews across all profiles. Previously exported reports remain on disk.
- **On the network.** Live research contacts the websites you choose. Importing accounts, running scheduled checks and generating standard drafts make no model requests.
- **Optional AI.** With an API key configured, **Refine with AI** followed by **Confirm request** sends the company name, buyer role, offer and quoted passage to OpenAI for one potentially billable request. The response can suggest copy. It cannot change the source or priority. Check the wording before using it.

### Configuration

All settings are optional. Copy [`.env.example`](.env.example) to `.env` in the project root, uncomment the settings you need and restart the server. Keep credentials, `.osr/` and `output/` out of version control.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4317` | Local web server port |
| `OSR_DB` | `.osr/accounts.sqlite` | SQLite path, relative to the working directory unless absolute |
| `OPENAI_API_KEY` | Unset | Enables optional draft refinement |
| `OPENAI_MODEL` | `gpt-5.4-mini` | Model requested for refinement |

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Startup fails on `node:sqlite` | Check `node --version` in the terminal running the app. Use Node 24+ and rerun `npm ci` and `npm run build`. |
| The address is already in use | Stop the other instance or set `PORT` to a free port. Run one server per database. |
| My list is missing | Switch from **Demo data** to **My accounts**. Check the current directory and `OSR_DB` if you launched the CLI elsewhere. |
| The company mentions a keyword but stays on Watch or Verify | Look at **Sources** for missing dates, a blocked page, a customer story or a mention without a matching action. |
| There is no draft button | Open the latest review and look for a qualifying, dated opportunity. The earlier demo review is read-only. |

## Development

[![Checks](https://github.com/darkzOGx/open-sales-researcher/actions/workflows/checks.yml/badge.svg)](https://github.com/darkzOGx/open-sales-researcher/actions/workflows/checks.yml)

Use `npm run dev` to run the API with Vite and live frontend updates. The production build serves the compiled React app and API from one Node process.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:ui
npm run build:demo
npm run test:demo
```

The build includes TypeScript checks. Tests use synthetic or recorded inputs and mocked network calls. Playwright launches a separate server with an in-memory database on port `4391`. On Windows it prefers Chrome at the standard installation path. Use `npm run format` to apply the repository’s formatting rules.

The demo tests serve `dist/demo/` on port `4392` under the GitHub Pages project path. They check the tour, tab isolation, reset and exports, and reject unexpected network requests. After checks pass on `main`, the [workflow](.github/workflows/checks.yml) publishes only that static directory to GitHub Pages.

| Where to start | Responsibility |
| --- | --- |
| [`web/`](web/) | React workspace, account brief, forms and responsive layout |
| [`src/research/`](src/research/) | Public website access, HTML extraction and optional writing assistance |
| [`src/decision.ts`](src/decision.ts) and [`src/workspace.ts`](src/workspace.ts) | Evidence rules, watches, history and profile-specific priorities |
| [`src/store.ts`](src/store.ts) and [`src/server.ts`](src/server.ts) | SQLite storage, queue, refresh schedule and local API |
| [`src/cli.ts`](src/cli.ts) and [`src/import.ts`](src/import.ts) | Terminal commands, reports, CSV import and export |
| [`tests/`](tests/) and [`ui-tests/`](ui-tests/) | Unit, integration and browser scenarios |

### Upgrading from v1

Keep any v1 reports you need as an archive. Install Node 24+, follow the [quick start](#quick-start) and import the original company domains. Existing v1 dossiers, scores and analysis files are not migrated. Create fresh assistant templates with `--assistant`. The v2 reader uses company pages and has no dependency on Tavily, RapidAPI or a GitHub token.

[Back to quick start](#quick-start)
