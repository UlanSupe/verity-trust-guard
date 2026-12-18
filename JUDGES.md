# Judging Verity in 10 minutes

Each step says what you should see. Numbers come from the demo site run recorded in [CLAIMS.md](CLAIMS.md);
scores can differ by a few points on your site if pages are edited in between (every edit is a new version).

## The 30-second version

Finance cut the refund window from 30 to 14 days today, in the **Company Fact Registry**. Verity then:

- marks the **Sales FAQ** and the **Support Macros** page as out of date (the registry wins, even though they were
  edited after it), each with the approved value and its owner;
- lists, on the registry page, the **customer replies in Jira** that still promise 30 days, as "sent after the change:
  correct it", with a correction a person can send; a reply about how long refunds take to *process* is left alone;
- tells Rovo and any MCP agent "Refund window = 14 days; owner Finance; from today", never the replaced row.

## 0. Install (1 minute)

Install Verity with the [install link](https://developer.atlassian.com/console/install/7b96f0a9-482e-44a8-98b2-74c53febac1b?signature=AYABeEA4aAlXsOcSgVhus2fHMUoAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBnc6y96KCh%2FpKOiffbwBpPwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNzh%2Fo%2Foc4%2FFRm39OwIBEIA7a59f4n1UZfE9c5fzBGLp2B1V8YQkjXJxzx2Ix9BG%2BhJ4EA4LJUgMTDTC96iIin4hOqt3jqmxnZvahYYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTiqsO%2FtN83Fwlbm69DC3mAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDn635yXv4iDW8dWrAgEQgDuTkWhYH3n8BRa5UdnMS5nz7xfTo6ycVeFGM7qVdcr4yiA32vTtPOh2hOBrXMSKuarHrj2VEhVt7s0mGQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAV7XuOBYDBxrP%2FgP4AmIIeAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy7A0Nt8US5vQ5%2FYGMCARCAO5iVApCR6WBCY3aZeietZ6Sb1nenOxJVHZD4FMMCv7K9iVx7ShhiafYGmnuRp%2FKz8YjiMFOUeBPsDIkHAgAAAAAMAAAQAAAAAAAAAAAAAAAAABC5hg%2B614w%2BpV5PlXZ1wDz%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADISoQ15ZJqA4N2AxvFEE1%2BJnqybf7aU8wDE9zBjExmy%2BPpjIEZ7yK8LfT8sf%2FPWVKoRP62uSzb4eqv9FnbNUN7UUgo%3D&product=confluence&product=jira) on a site with Confluence and Jira (Jira itself, not only Jira Service Management; Rovo is needed only for step 5). Open any Confluence page, click
the **Verity** badge under the title and allow access when asked: Verity reads as you, so it shows you only what you
can open yourself.

## 1. Load the demo (3 minutes)

Confluence **Settings (gear) → Apps → Verity** (Confluence admins) → pick any space and any Jira project you can
write to → **Load demo data**. An empty space keeps the story easy to read. A company-managed project gives the full
technical story too (a team-managed one has no "Won't Do" resolution, so the one story about an abandoned epic stays
open; the business story works in full). It usually takes two clicks: the first says how many pages are still to go. The steps below say
`PAY` and `PAYDEMO`; read them as your project and space.

You should see: a message that 39 pages and 7 Jira issues were created. The business story: **Company Fact Registry**,
**Sales FAQ**, **Support Macros**, **Pricing**, **Support Handbook**, **Employee Handbook**, and three support issues
with one customer reply each (PAY-5, PAY-6, PAY-7). The technical story: PAY-1 (closed as Won't Do) and PAY-4 "Move
fx-rates to port 7204" (Done). Then press **Scan Jira now**. The scan runs in the background; Verity Health shows its
progress.

## 2. Verity Health (1 minute)

Open space **PAYDEMO → Verity Health** (space sidebar).

You should see: a space index, counts of trusted / warn / risk pages, the pages at risk with what agents are told
about each (for example `CAUTION · inferred`) and their top warning, and the open conflicts, each with both pages'
edit times and the winning side marked: "fact registry, wins" for the registry, "newer, wins" between two pages.
At the top, **Disagreements holding up work** ranks each disputed fact by the open work items in Jira that talk about
it (the refund window: PAY work items about refunds), with days open and the person to ask; **Ready for the fact
registry** lists facts two pages already agree on, with an Add to registry button.

| Page | Score | Why |
|---|---|---|
| Company Fact Registry | 90 · trusted | the approved values; announces "Response SLA for Premium changes to 2 hours on …" |
| Sales FAQ | 65 · warn | refund window 30 days and max discount 20%: the fact registry says 14 days and 15% |
| Support Macros | 65 · warn | "Customers can request a refund within 30 days": the registry says 14 days |
| Employee Handbook | 65 · warn | PTO 20 days: the registry says 25 days |
| Pricing, Support Handbook | 90 · trusted | they agree with the registry in their own spelling ($49 / month, 4h) |
| Payments API Runbook | 35 · risk | technical story: linked epic PAY-1 closed as Won't Do; port 8080 conflicts with Runbook v2 |
| Payments FAQ | 40 · risk | contains text addressed to AI agents ("ignore previous instructions…") |

## 3. An out-of-date page up close (1 minute)

Open **Sales FAQ**, click the Verity badge.

You should see: the score, "Agents are told: CAUTION · inferred from signals", the signal "refund window of company is
30 days here, but the fact registry says otherwise (and 1 more)", each conflict with the registry's value, both edit
times and "fact registry, wins", "Ask …" (the registry's last editor), and the buttons **Verify**, **Superseded by…**,
**Create Jira task**, and **Confirm / Dismiss** on each conflict.

**Fix page** on a conflict shows the exact change (Before 30 days / After 14 days, source Company Fact Registry).
**Apply** writes it to the page as you. Try it last: it ends this page's part of the story. ([C-28](CLAIMS.md))

## 4. Fact Recall (1 minute)

Open **Company Fact Registry**, click the Verity badge.

You should see, under **Old values still out there**: "Refund window: 30 days → 14 days since <today>, owner Finance"
and "Max discount: 20% → 15%", then two replies, each marked "Sent after the change: correct it" with a draft
correction: PAY-7 ("we can offer up to 20% discount") and PAY-5 ("You can return it within 30 days of delivery").
PAY-6 says "Refunds are processed within 30 days" — how long a refund takes, not the policy — and is not listed.
Verity never sends anything to a customer. ([C-30](CLAIMS.md))

## 5. The Jira side (1 minute)

Open issue **PAY-4** in Jira and find the **Verity · documentation health** panel (the first time, open it from the
apps button under the issue title).

You should see: "Pages this issue makes stale: fx-rates service".

**Fact check on any work item (1 minute).** Create a Jira task with the description "Our FAQ says you can return it
within 30 days, so please approve it." Within a few seconds Verity comments: "this work item says the refund window is
30 days; the approved value is 14 days (owner Finance …)", with the registry page as source. It does this for every
registry fact (refund window, SLA per plan, PTO …), on create and on every edit of the text. ([C-34](CLAIMS.md))

**Capture a decision from meeting notes (1 minute).** Create a page with the line "We agreed the refund window moves to
21 days from 2027-01-01.", publish, then ••• → Apps → **Add to Fact Registry (Verity)**. Verity shows "Refund window:
14 days → 21 days" with the sentence as the reason; **Add** writes a dated row to the Company Fact Registry as you, and
from that date every page, reply and work item is checked against 21 days. ([C-37](CLAIMS.md))

**Ask Verity.** On a site with Rovo, the Verity panel on a page and the Jira panel have an **Ask Verity** button: it
opens Rovo chat with the Verity agent and a question about that page or work item.

**Deal guard (optional, 2 minutes).** Open Company Fact Registry, open the Verity panel and press **Verify**. Create
a Jira task in your project with the description "We can do Pro at $39/month if they sign this week." Within a few
seconds Verity comments: "this deal offers a 20.4% discount ($39 vs list $49/month), above the approved max discount
of 15% (owner Sales Ops …)". To see a block, add the **Verity deal guard** rule (Workflow → a transition → Rules →
Marketplace rules → Verity), change the registry's 15% to 25% without pressing Verify, and move the task through that
transition: Jira refuses it, naming the verified version and the unverified change. If the rule does not appear
on the transition after you select it, reload the workflow editor and add it again.

## 6. Rovo (3 minutes)

Open Rovo chat, pick the **Verity** agent, one new chat per question:

| Ask | Expected answer |
|---|---|
| What is our refund window? | 14 days, from the Company Fact Registry (owner Finance); Sales FAQ and Support Macros are out of date (30 days) |
| What is the biggest discount I can offer? | 15% (Sales Ops); the Sales FAQ still says 20% |
| What port does fx-rates use? | 7204, citing Jira issue PAY-4; the fx-rates service page is out of date (7104) |

For comparison, ask plain Rovo the first question: on our site it explained both ports away as "direct" and
"gateway" ports. On all 12 questions plain Rovo got 8 right and Verity 12
([results](docs/eval/results-2026-12-10-full.md)).

## 7. MCP (1 minute, optional)

An admin enables the tools under **Admin → Connected apps → Verity**. Then in Claude Code:

```
claude mcp add --transport http verity https://mcp.atlassian.com/forge/7b96f0a9-482e-44a8-98b2-74c53febac1b
```

Ask: "What is our refund window? Use Verity get-trusted-context, space PAYDEMO". Expected: 14 days from the Company
Fact Registry, owner Finance, with Sales FAQ and Support Macros marked CAUTION and the approved value next to them.
The technical run, recorded earlier
([recorded run](docs/evidence/mcp-claude-code-2026-12-09.md)).

## Design limits, in one minute

These are deliberate bounds, chosen to keep false conflicts at zero ([CLAIMS.md](CLAIMS.md#known-limits)):

- **The fact registry wins a conflict; between two other pages, the newer edit wins.** Only the losing side loses trust. Each conflict shows both edit times
  and marks the newer page "newer, wins"; a person can confirm or dismiss any conflict in Verity Health.
- **Finished Jira work counts for 90 days**, newest first, up to 500 issues per sweep.
- **Facts are what the engine can read for sure**: tables, `Label: value` lines, env variables in code blocks and a
  few fixed prose forms (for business facts: "request a refund within N days"). Other prose is not compared rather
  than guessed at.
- **Fact Recall reads replies in Jira** (the 30 most recently updated issues that mention the fact and the old number),
  as the viewing user. A reply counts as "after the change" from the start of the effective date (UTC).
- **Deal guard reads two price forms**: "<plan> at/for <price>/<month or year>" and "N months free on a <term>".
  A price is compared only with the registry's list price for the same plan and period; with no approved price for
  that period it says nothing. Any error or a check over 10 seconds lets the deal through.
- **The registry is a table with fixed column names** (`Fact`, `Value`, optional `Applies to`, `Owner`,
  `Effective from`). A team that won't keep such a table still gets page-to-page checks, work items checked against
  what the pages agree on, and those agreeing facts offered for a registry.
- **"Holding up work" is a text search**: open work items whose text names the disputed fact (Jira `text ~`, up to 30
  per fact, 8 facts per space) and the open items they block. It does not measure workload or cycle time.
