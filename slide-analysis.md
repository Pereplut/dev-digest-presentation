# DevDigest deck: slide analysis

**Deck file:** `DevDigest.pptx`. It is 16:9 widescreen, with a dark theme matching the app's own dark UI.
- 22 main slides and 3 backup slides.
- Speaker notes on every slide come from `talk-script.md`.

**Story arc:**
1. Problem, then idea, then proof in numbers.
2. How it works.
3. Product tour.
4. Live demo.
5. How it was built.
6. Roadmap, then Q&A.

The tour slides (7–14) follow the same order as the demo, so they work as a fallback if the demo fails.

**Visual system:**
- One violet accent.
- Severity colours taken from the app: red for critical, amber for warning, blue for suggestion. Green means "grounded" or "good".
- Rounded panels, and icons in tinted circles.
- Every slide title states the slide's message, not just its topic.

| # | Slide (title = message) | Purpose | Visual | Screenshot / data source |
|---|---|---|---|---|
| 1 | DevDigest | Opening and tagline | Logo tile, title, tagline | `screenshots/11-multi-agent.png` |
| 2 | Code review is the bottleneck, and AI made it noisier | Set out the problem: the 4 pains | 2×2 icon cards | none |
| 3 | A review studio on your machine, with your keys | The idea in one sentence, and 4 principles | Quote and 4 pillar cards | none |
| 4 | About half a cent per agent run | Credibility with real numbers | 6 stat callouts and a native bar chart of findings by severity | `stats.json` (dev DB) |
| 5 | Five packages, one Zod contract | Architecture | Native-shape diagram of your machine vs outside | README mermaid, re-drawn |
| 6 | Every finding has to prove itself | Review pipeline, with the grounding gate as the key idea | 6-step flow with the gate highlighted | `reviewer-core/README.md` |
| 7 | Every PR shows its score, findings and cost | Add a repository and import PRs | Text and screenshot | `01-pr-list.png` |
| 8 | Know what the PR is about before you read it | Brief, Intent and Blast radius, with a **"Next: Jira"** tag on Intent | 3 cards and a screenshot | `16-pr-overview-23.png` (PR Brief with risk areas) |
| 9 | Files in the order a reviewer should read them | Smart Diff | Numbered role list and a screenshot | `03-pr-diff.png` (cropped) |
| 10 | Every run is visible: verdict, severity, cost | Run history, cost per run, failures, feedback loop | Text and screenshot | `04-pr-findings.png` |
| 11 | Reviewers that enforce your house style | Agents, Skills, Conventions | 3 columns and 2 screenshots | `09-skills.png`, `10-conventions.png` |
| 12 | Parallel reviewers, and where they disagree | Multi-agent review | 2 screenshots and a key message | `11-multi-agent.png`, `11b-multi-disagree.png` |
| 13 | Measure prompt changes instead of guessing | Evals: recall, precision, citation | Metric cards and a screenshot | `07-agent-evals.png` |
| 14 | One click puts the same agent in GitHub Actions | Export to CI, ADR 0001 and ADR 0002 | Wizard screenshot and 2 ADR cards | `08b-ci-wizard.png` |
| 15 | Coding agents can call DevDigest as a tool | MCP server | Flow diagram and 5 tool chips | `mcp/README.md` |
| 16 | A guided tour of the codebase for new joiners | Onboarding tour | Section chips and a screenshot strip | `12-tour.png` (First tasks) |
| 17 | Live demo | Hand-off to the browser, with the run-sheet on screen | 7 numbered steps | none |
| 18 | Spec-driven development with a chain of subagents | How it was built | 5-phase chain and 3 gate cards | `.claude/agents/README.md`, `AGENTS.md` |
| 19 | One test suite and one CI workflow per package | Engineering quality | 6 suite cards | `TESTING.md`, workflows |
| 20 | How the project remembers what surprised us | **What INSIGHTS.md is and how it works** (write, trigger, route), plus 3 real lessons | Loop cards, a token-saving callout and lesson cards | `scripts/insights-for.sh`, `.claude/hooks/insights-session-start.py`, `INSIGHTS.md` files |
| 21 | What comes next | Roadmap, with Jira-enriched intent and Team mode highlighted | 5 icon rows | specs 0016–0022 |
| 22 | Questions? | Q&A | Centred | none |
| B1 | From one laptop to a shared team server | Backup for the hosting question | "Already in the code" vs a 7-step path | `db/schema/core.ts`, `_shared/context.ts`, `adapters/auth/local.ts`, `server.ts:33` |
| B2 | Authentication and multi-tenancy (proposed design) | Backup for the auth follow-ups | Request flow and 4 cards | `AuthProvider` / `SecretsProvider` ports in `vendor/shared/adapters.ts` |
| B3 | Other likely questions | Backup: privacy, cost, false positives, competitors, models, Jira | 6 Q&A cards | `talk-script.md` Q&A prep |

## Timing
The targets in `talk-script.md` add up to about 39 minutes, including the 8.5-minute demo. To fit a 35-minute slot, take time from these:
- Slide 16: skip it.
- Slide 19: give it 30 seconds.
- Slides 9 and 10: merge them while you talk, since the demo shows both.

## Known limitations of the screenshots
- **Intent card:** not shown, on purpose. Deriving intent needs an OpenAI key, and this setup uses no OpenAI, so the review log says `Intent skipped`. Slide 8 uses PR Brief as its main image, and the Intent card is presented as the feature that Jira will extend.
- **Onboarding tour:** this repository's tour has not been generated (the "Regenerate" button calls the LLM), so the slide shows the "First tasks" section, which is built without an LLM.
- **CI wizard:** shows step 1 (Target) only. Nothing was installed.
- **Smart Diff:** a finding written in Chinese renders as boxes in headless Chrome, which lacks CJK fonts. The image is cropped below it.

## How to regenerate
- Screenshots: `agent-browser set viewport 1600 1000`, then `open <url>` and `screenshot <file>` against `./scripts/dev.sh --no-seed`.
- Deck: `build/build.js` (pptxgenjs) with cropped images in `build/crops/` (from `build/crop.js`). To rebuild: `cd build && npm i && SKILL_DIR=<pptx skill dir> node build.js`. Speaker notes are re-read from `talk-script.md`, so edit the script and rebuild.
