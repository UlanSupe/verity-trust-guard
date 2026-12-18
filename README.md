# Verity — Trust Guard for Confluence & Jira

One approved answer for the facts every team repeats: refund window, discount cap, SLA, price, time off.

[![CI](https://github.com/UlanSupe/verity-trust-guard/actions/workflows/ci.yml/badge.svg)](https://github.com/UlanSupe/verity-trust-guard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Tests: 365 passing](https://img.shields.io/badge/tests-365%20passing-brightgreen.svg)](src)
[![Runs on Atlassian: eligible](https://img.shields.io/badge/Runs%20on%20Atlassian-eligible-0052CC.svg)](CLAIMS.md)

Codegeist 2026 · Apps for Business Teams · Atlassian Forge app for Confluence and Jira, with a Rovo agent and MCP tools.

**Install:** [one-click install link for Confluence and Jira](https://developer.atlassian.com/console/install/7b96f0a9-482e-44a8-98b2-74c53febac1b?signature=AYABeEA4aAlXsOcSgVhus2fHMUoAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBnc6y96KCh%2FpKOiffbwBpPwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNzh%2Fo%2Foc4%2FFRm39OwIBEIA7a59f4n1UZfE9c5fzBGLp2B1V8YQkjXJxzx2Ix9BG%2BhJ4EA4LJUgMTDTC96iIin4hOqt3jqmxnZvahYYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTiqsO%2FtN83Fwlbm69DC3mAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDn635yXv4iDW8dWrAgEQgDuTkWhYH3n8BRa5UdnMS5nz7xfTo6ycVeFGM7qVdcr4yiA32vTtPOh2hOBrXMSKuarHrj2VEhVt7s0mGQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAV7XuOBYDBxrP%2FgP4AmIIeAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy7A0Nt8US5vQ5%2FYGMCARCAO5iVApCR6WBCY3aZeietZ6Sb1nenOxJVHZD4FMMCv7K9iVx7ShhiafYGmnuRp%2FKz8YjiMFOUeBPsDIkHAgAAAAAMAAAQAAAAAAAAAAAAAAAAABC5hg%2B614w%2BpV5PlXZ1wDz%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADISoQ15ZJqA4N2AxvFEE1%2BJnqybf7aU8wDE9zBjExmy%2BPpjIEZ7yK8LfT8sf%2FPWVKoRP62uSzb4eqv9FnbNUN7UUgo%3D&product=confluence&product=jira) ·
**See it without installing:** [the demo space, rendered by the real engine](https://ulansupe.github.io/verity-trust-guard/demo/) ·
**Judges:** [JUDGES.md](JUDGES.md) (10 minutes)

| Proof at a glance | |
|---|---|
| **Fact registry wins:** a page that repeats an old refund window or discount cap loses trust, even when it was edited after the registry | [C-29](CLAIMS.md) |
| **Deal guard (experimental):** a Jira transition checks the deal against the registry's max discount and comments with the approved limit and its owner; it blocks only when the registry is verified | [C-32](CLAIMS.md) |
| **A price is a discount too:** "Pro at $39/month" against a $49/month list price is 20.4% over a 15% cap, said the moment the deal is saved; raising the cap in an unverified registry edit does not wave the deal through. 50 deals written by someone else: 14/14 caught, 0 false alarms | [C-33](CLAIMS.md) |
| **Decisions captured from meeting notes:** ••• → Add to Fact Registry turns "moves to 21 days from 2027-01-01" into a dated registry row with its reason; 0 false proposals on 5,933 Apache pages | [C-37](CLAIMS.md) |
| **Fact check on every work item:** a request, ticket or HR question that states an old value ("return it within 30 days") gets a comment with the approved value, owner and source the moment it is saved; 0 flags on 5,933 Apache pages | [C-34](CLAIMS.md) |
| **What holds up work:** Verity Health ranks each disputed fact by the open Jira work items that talk about it (and what those block), with days open and the person to ask; the fix task lists the waiting items | [C-41](CLAIMS.md) |
| **No registry row? The pages decide:** a work item is checked against what the pages agree on, and facts two pages agree on are offered for the registry in one click | [C-39](CLAIMS.md), [C-40](CLAIMS.md) |
| **Fact Recall:** customer replies that still promise the old value are found and marked "sent after the change: correct it", with a draft; a processing-time sentence is not mistaken for the policy | [C-30](CLAIMS.md) |
| **Agents get today's value only:** Rovo and MCP receive "Refund window = 14 days; owner Finance; from 2026-12-13", never the replaced row | [C-31](CLAIMS.md) |
| **0 false conflicts** on 5,933 real pages from 15 Apache Confluence spaces, rerun with the business rules | [C-04](CLAIMS.md), [C-21](CLAIMS.md) |
| **Rovo 8/12 → 12/12** on the same questions, 0 stale answers with Verity | [C-06](CLAIMS.md) |
| **One-click fix:** Fix page → preview → Apply writes the approved value as the person; 65 → 100 live | [C-28](CLAIMS.md) |
| **Permissions:** nothing about a page or issue (keys included) reaches a user or agent who cannot open it | [C-14](CLAIMS.md) |
| **Runs on Atlassian:** eligible, no egress, no LLM calls; 365 tests passing | [C-15](CLAIMS.md), [C-19](CLAIMS.md) |

## Built for

- **Track: Apps for Business Teams.** Sales, Support, Finance and HR repeat the same facts in FAQs, macros, handbooks
  and replies to customers. When one changes, the copies don't. Verity puts the approved value in front of whoever is
  about to act on it.
- **Best Rovo Agent:** the Verity agent answers from the registry first and names the approved value when a page is out of date ([C-06](CLAIMS.md), [C-31](CLAIMS.md)).
- **Best MCP App:** six tools through Atlassian's MCP endpoint, tested live from Claude Code ([C-13](CLAIMS.md)).
- **Best Teamwork Graph Integration:** a persisted Cypher query tells agents who worked on each page ([C-17](CLAIMS.md)).
- **Best Marketplace Published App:** listing pack ready in [docs/marketplace/listing.md](docs/marketplace/listing.md).

## The problem

Finance shortens the refund window from 30 to 14 days. The Sales FAQ, the support macro and the employee who answered
a customer yesterday still say 30. Nobody knows which copies exist, and Rovo quotes whichever page it finds first.

## What Verity does

- **A fact registry the owners keep.** One Confluence table, `Fact | Value | Applies to | Owner | Effective from | Why`.
  Each team owns its rows. The registry's value wins over every copy, whatever the edit dates, and its reason travels
  with it: into every comment Verity leaves and every agent answer. ([C-29](CLAIMS.md), [C-36](CLAIMS.md))
- **Decisions go in from the meeting.** On meeting notes, ••• → Apps → **Add to Fact Registry** lists the sentences
  that change an approved value ("the refund window moves to 21 days from 2027-01-01"); one click adds a dated row with
  the sentence as its reason, written as you. ([C-37](CLAIMS.md))
- **No registry yet? Start from the pages.** A fact the registry does not hold is checked on work items against what
  the Confluence pages say, when they all say the same thing (the comment names the pages and says it is a documented,
  not an approved, value). Verity Health lists such facts as **Ready for the fact registry**: one click adds the row.
  ([C-39](CLAIMS.md), [C-40](CLAIMS.md))
- **What holds up work.** Verity Health puts each disputed fact next to the open Jira work items that talk about it
  and the items those block, with how long it has been open and the person to ask; the people most work waits on come
  first. The fix task lists the waiting work, and the agent answers "what is stuck, and on whom?". ([C-41](CLAIMS.md))
- **Every copy checked.** A FAQ line, a handbook table, a sentence in a support macro ("request a refund within 30 days"):
  when it disagrees with the registry, the page loses trust and says which value is approved and who owns it.
  "$49.00/month" and "49 USD" are the same price; Premium and Standard SLAs never get mixed up. ([C-29](CLAIMS.md))
- **Changes on a date.** A row with a future date is announced ("Response SLA for Premium changes to 2 hours on
  2027-01-12") and takes over by itself on that day. ([C-29](CLAIMS.md))
- **Fact Recall.** After a change, the registry page lists the replies in Jira that still give the old value, as
  "sent after the change: correct it" (with a correction draft that a person sends) or "promised before the change:
  keep it". ([C-30](CLAIMS.md))
- **Deal guard (experimental).** Add the "Verity deal guard" rule to a transition in a company-managed Jira
  workflow. A deal that offers more than the registry's max discount gets a comment with the approved limit, its
  owner and the source page; it is blocked only when the registry page is verified. ([C-32](CLAIMS.md))
  It also reads prices below list and free months ("Pro at $39/month" = 20.4% off $49/month) and comments as soon as
  a deal is created or edited. The verified registry version is the one enforced: an unverified edit that raises the
  cap is shown in the message, not used. ([C-33](CLAIMS.md))
- **Fix in one click.** Fix page shows Before/After and writes the approved value as the person. ([C-28](CLAIMS.md))
- **Agents answer with today's value.** Rovo and any MCP client get the rows in force, with owner and date, and every
  out-of-date page comes with the approved value instead. ([C-31](CLAIMS.md), [C-12](CLAIMS.md))
- **Zero setup, nothing leaves Atlassian.** No LLM calls, no egress. ([C-15](CLAIMS.md))

It also keeps technical docs honest (pages that disagree on a port or version, linked Jira work closed as Won't Do,
finished issues that changed a setting) — the engine that the business rules are built on. ([C-01](CLAIMS.md)–[C-11](CLAIMS.md))

Where it shows up: the page byline (badge + panel), **Verity Health** for each space, **Verity settings** (with
"Load demo data"), a **Jira issue panel**, the **Verity agent** in Rovo, and **MCP tools** for Claude Code and other clients.

## How it connects

```mermaid
flowchart LR
  reg["Company Fact Registry<br/>Refund window 30 → 14 days<br/>owner Finance · from today"]
  faq["Sales FAQ<br/>says 30 days · trust 65"]
  macro["Support Macros<br/>'refund within 30 days' · trust 65"]
  reply["PAY-6 customer reply<br/>'return it within 30 days'"]
  agent["Rovo agent / MCP client"]
  person["Support agent"]
  reg -- "registry wins" --> faq
  reg -- "registry wins" --> macro
  reg -- "Fact Recall: sent after the change" --> reply
  reply -. "correction draft" .-> person
  faq -- "Fix page: 30 → 14" --> reg
  agent -- "USE: 14 days, owner Finance" --> reg
  agent -. "CAUTION + approved value" .-> faq
  classDef risk stroke:#c9372c,stroke-width:2px
  classDef ok stroke:#1f845a,stroke-width:2px
  classDef jira stroke:#0c66e4,stroke-width:2px
  class faq,macro risk
  class reg ok
  class reply jira
```

The engineering half of the story, drawn by the real engine over the demo pages: [demo page](https://ulansupe.github.io/verity-trust-guard/demo/).

## Why agents can trust what Verity gives them

| Guard | What it does | Proof |
|---|---|---|
| Stale values never reach the agent as current | the older side of a conflict is `DONT_USE`, and the agent gets the newer value with its source page | [C-12](CLAIMS.md) |
| Rovo answers checked live | 12 questions, one new chat each: plain Rovo 8/12 (2 stale values stated as current), Verity agent 12/12, 0 stale | [C-06](CLAIMS.md) |
| Every answer has a receipt | `verified` (a person confirmed that exact version), `inferred` or `unknown`; on `unknown` the agent abstains instead of guessing | [C-23](CLAIMS.md) |
| Jira text is untrusted too | an issue summary or description addressed to agents gives no facts and never reaches an agent as a title | [C-24](CLAIMS.md) |
| Text addressed to agents is quarantined | "ignore previous instructions", hidden zero-width or tag characters: the page is forced to risk, gives no facts, its text is withheld | [C-08](CLAIMS.md) |
| Low false-alarm rate on real docs | 5,933 Apache pages: 0 false conflicts, 1 page (0.09%) wrongly flagged for agent text | [C-04](CLAIMS.md) |
| Agents see only what the user can open | every read goes through the caller's Confluence and Jira permissions; issue keys and fix-task keys too | [C-14](CLAIMS.md) |
| Today's value, not the history | a registry result carries only the rows in force, with owner and date; replaced rows never reach the agent | [C-31](CLAIMS.md) |
| Works from any MCP client | six tools (`get-trusted-context`, `get-page-trust`, `list-conflicts`, `record-verdict`, `create-fix-task`, `apply-fix`) called live from Claude Code | [C-13](CLAIMS.md), [C-28](CLAIMS.md) |
| Customer replies are never sent by Verity | Fact Recall reads replies as the viewing user and drafts a correction; a person sends it | [C-30](CLAIMS.md) |
| Fixes are exact | Fix page changes only the one cell, line or variable that states the stale fact, shows Before/After first, and refuses link targets and sources edited since the scan | [C-28](CLAIMS.md) |
| Writes need a person | verdicts and fix tasks only after the user agrees, under their own edit rights | [docs/marketplace/security.md](docs/marketplace/security.md) |
| No model in the loop | Verity makes no LLM calls; scores come from Jira and page facts, so they cannot be talked into a different answer | [C-15](CLAIMS.md) |

## Results

| What | Result | Claim |
|---|---|---|
| Business demo: registry + 5 pages that repeat its facts + 3 customer replies | 4 of 4 out-of-date copies found (Sales FAQ ×2, Support Macros, Employee Handbook), the 2 agreeing pages clean; 2 of 2 old-value replies found, the processing-time trap ignored | [C-29](CLAIMS.md), [C-30](CLAIMS.md) |
| 12 questions in Rovo chat, one new chat each, without and with the Verity agent | plain Rovo 8/12 correct (2 stale values stated as current); Verity 12/12, 0 stale | [C-06](CLAIMS.md) |
| Real documentation: 5,933 pages in 15 public Apache Confluence spaces | 0 false conflicts; 1 page (0.09%) wrongly flagged for agent text | [C-04](CLAIMS.md) |
| Planted technical conflicts in the demo space | 7 of 7 found, none elsewhere | [C-03](CLAIMS.md) |
| 100 conflicts planted in real Apache pages | 100/100 reported, once the fact is extracted (only 23% of pages had an extractable fact) | [C-05](CLAIMS.md) |
| All five MCP tools called live from Claude Code, the two write tools included | all worked; one wrong link found and fixed | [C-13](CLAIMS.md) |

A static page built from the real engine shows the demo space without installing anything:
[ulansupe.github.io/verity-trust-guard/demo](https://ulansupe.github.io/verity-trust-guard/demo/).

Every number here has a row in [CLAIMS.md](CLAIMS.md) saying how it was checked, including what we have **not**
verified.

## Screenshots

| Verity Health | Page byline |
|---|---|
| ![Verity Health](docs/img/health.png) | ![Byline](docs/img/byline.png) |
| **Jira issue panel** | **Rovo agent** |
| ![Issue panel](docs/img/issue-panel.png) | ![Rovo](docs/img/rovo.png) |

## Try it

- **Judges:** [JUDGES.md](JUDGES.md) — a 10-minute path with what you should see at each step.
- **Install:** [production install link](https://developer.atlassian.com/console/install/7b96f0a9-482e-44a8-98b2-74c53febac1b?signature=AYABeEA4aAlXsOcSgVhus2fHMUoAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBnc6y96KCh%2FpKOiffbwBpPwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNzh%2Fo%2Foc4%2FFRm39OwIBEIA7a59f4n1UZfE9c5fzBGLp2B1V8YQkjXJxzx2Ix9BG%2BhJ4EA4LJUgMTDTC96iIin4hOqt3jqmxnZvahYYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTiqsO%2FtN83Fwlbm69DC3mAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDn635yXv4iDW8dWrAgEQgDuTkWhYH3n8BRa5UdnMS5nz7xfTo6ycVeFGM7qVdcr4yiA32vTtPOh2hOBrXMSKuarHrj2VEhVt7s0mGQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAV7XuOBYDBxrP%2FgP4AmIIeAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy7A0Nt8US5vQ5%2FYGMCARCAO5iVApCR6WBCY3aZeietZ6Sb1nenOxJVHZD4FMMCv7K9iVx7ShhiafYGmnuRp%2FKz8YjiMFOUeBPsDIkHAgAAAAAMAAAQAAAAAAAAAAAAAAAAABC5hg%2B614w%2BpV5PlXZ1wDz%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADISoQ15ZJqA4N2AxvFEE1%2BJnqybf7aU8wDE9zBjExmy%2BPpjIEZ7yK8LfT8sf%2FPWVKoRP62uSzb4eqv9FnbNUN7UUgo%3D&product=confluence&product=jira) — Confluence and Jira, version 2.18.0, checked on a brand-new site (see C-18, C-27).
- **From source:** [docs/SETUP.md](docs/SETUP.md).
- **MCP (Claude Code):**

  ```
  claude mcp add --transport http verity https://mcp.atlassian.com/forge/7b96f0a9-482e-44a8-98b2-74c53febac1b
  ```

  Agent rules: [skills/verity/SKILL.md](skills/verity/SKILL.md).

## How it works

```
Confluence page events ─┐                       ┌─► Page byline · Verity Health · Settings (UI Kit)
Daily sweep ────────────┼─► Forge queue ─► scan ─┤
Finished Jira issues ───┘     (parse → facts →   ├─► Jira issue panel (issue properties)
                               conflicts → score)│   registry wins; Fact Recall reads Jira replies on view
                                    │            └─► Rovo agent + actions · MCP tools
                                    ▼
                               Forge SQL (pages, facts, conflicts, signals)
```

- `src/engine`: pure functions — parse storage format, extract facts, find conflicts, compute signals and the score.
- `src/scan`: queue consumers that scan pages and finished Jira issues.
- `src/actions`: what the Rovo actions and MCP tools return; every read is filtered by the caller's own permissions.
- `src/ui`: UI Kit modules.

Tests: `npm test` (vitest), types: `npm run typecheck`.

## Docs

[JUDGES.md](JUDGES.md) · [CLAIMS.md](CLAIMS.md) · [PRIVACY.md](PRIVACY.md) · [TERMS.md](TERMS.md) · [THREAT_MODEL.md](THREAT_MODEL.md) · [docs/SETUP.md](docs/SETUP.md) ·
[evaluation](docs/eval/) · [decisions](docs/decisions.md) · [video script](docs/video-script.md) · [LICENSE](LICENSE) (MIT)
