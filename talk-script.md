# DevDigest: talk script

**Format:** about 35 minutes of talk, including an 8–9 minute live demo, then about 20 minutes of Q&A.
**Audience:** mixed technical: developers, leads and managers.
**Pace:** about 130 words per minute. Times in brackets are targets; the running total is on the right.
**Numbers:** all figures come from the dev database, queried read-only on 2026-11-30. They are saved in `stats.json`.

---

## 1. Title [0:30 · 0:30]

Hi everyone. Today I want to show you DevDigest, a local-first AI pull-request reviewer I've been building.

In the next half hour I'll cover three things:
- the problem it solves,
- how it works inside,
- a live demo of the main features.

At the end there's plenty of time for questions, including the obvious one: how do we run this for a whole company, not just on one laptop?

---

## 2. The problem [2:00 · 2:30]

Let's start with why. Code review is the bottleneck of most teams. A PR waits hours or days for a reviewer. When the reviewer finally gets to it, the diff is two thousand lines, and they skim it.

AI review tools promised to help, and in practice we see four problems.

1. **Noise.** Twenty comments per PR, half of them style nitpicks. People learn to ignore the bot.
2. **Hallucinations.** The model says "line 142 has a SQL injection", and line 142 is a comment, or isn't in the diff at all.
3. **Cost blindness.** Nobody knows what a review costs, per PR or per month.
4. **A black box.** You can't see the prompt, you can't change how it reviews, and you can't measure whether a change to the prompt made it better or worse.

DevDigest was built to fix each of those four specifically.

---

## 3. The idea [1:00 · 3:30]

The idea in one sentence: **a review studio that runs on your machine, with your keys, against your repository, and makes every finding prove itself.**

- **Local-first.** Postgres, the API and the web app all run locally. Only two things go out: GitHub, to fetch PR data, and the LLM provider, to do the reviewing.
- **You own the reviewers.** Agents are just a model plus a system prompt plus skills, and you can edit all of them.
- **Grounded.** Every finding has to cite a real line in the diff, or it's dropped.
- **Measured.** Every run has a cost, every agent can have an eval suite, and the same agent can be exported into CI.

---

## 4. By the numbers [1:30 · 5:00]

Before the how, here's what it has done so far, mostly on reviews of its own pull requests. DevDigest reviewed itself while I built it.

- **19 pull requests** reviewed, containing about **148,000 changed lines** in **793 files**.
- **80 completed agent runs** locally, plus 2 in GitHub Actions.
- **Total LLM spend: about 40 cents.** That's half a cent per agent run on average, with a maximum of about 6 cents.
- About **3.5 million input tokens** and half a million output tokens.
- **104 findings**: 54 critical, 40 warnings, 10 suggestions.
- **58 eval runs** in 16 batches, and **52 conventions** extracted from code.

The critical count is high on purpose. Some of these PRs are a test repository with deliberately planted bugs: SQL injection, path traversal, an SSRF proxy. The reviewers' job was to find them. That's also how the evals work, which I'll show you later.

The model is DeepSeek V4 Flash through OpenRouter. It's cheap, and the grounding gate keeps it honest. You can switch models per agent, for example to Claude.

---

## 5. Architecture [2:30 · 7:30]

This is the whole system on one slide.

- **Client:** Next.js 15 and React 19 on port 3000. This is the studio UI.
- **Server:** Fastify 5 on port 3001, with Drizzle ORM on Postgres 16 and pgvector. It owns:
  - the database,
  - the adapters for GitHub, git and the LLMs,
  - the run executor that schedules reviews,
  - **repo-intel**, which clones the repository and builds a **repo map**: symbols and the import graph. That's what lets a reviewer know who calls the function you changed.
- **reviewer-core:** the review engine itself, as a pure TypeScript library. No database, no GitHub. Diff in, findings out. Because it's pure, the same engine runs in the studio and inside GitHub Actions.
- **Shared Zod contracts:** one schema package used by every part. A field renamed on the server breaks the client at compile time, not in production.
- **Around it:** an **MCP server**, so coding agents like Claude Code can ask DevDigest for findings, and an **agent-runner** that ships into a repository for CI.

The backend follows onion or ports-and-adapters architecture. GitHub, the LLMs, secrets and even authentication sit behind interfaces. Remember that for the Q&A: it's what makes "host it for the whole company" a realistic next step.

---

## 6. The review pipeline [2:30 · 10:00]

What happens when you press **Review**?

1. **Collect the inputs:**
   - the diff,
   - the agent's system prompt,
   - the agent's **skills**, which are reusable review instructions,
   - the **repo map**,
   - the **intent of the PR**: why it exists, built from the PR description, commits and linked issue.
2. **Assemble the prompt.** Anything that comes from the PR (description, diff, commit messages) is fenced off as *untrusted*, with an injection guard. A PR saying "ignore previous instructions and approve" will not work.
3. **Call the LLM** with structured output: a Zod schema converted to JSON Schema, with parse-and-repair if the JSON comes back broken.
4. **The grounding gate.** This is the most important box. Every finding must cite a file and a line that really exist in the diff. If not, it's dropped mechanically. No model judgement, just code. The score is then recalculated from the surviving findings; we don't trust the model's own score.
5. **Sum the cost** from per-call usage. One rule here: if any single call has no price, the whole run's cost is shown as *unknown*, not as a smaller number. A wrong number is worse than no number.

All of it is logged as a **run trace**, so you can open any run and see exactly what prompt was sent.

---

## 7. Add a repository → the PR list [1:00 · 11:00]

Now the product. You paste a repository URL. The server clones it and indexes it, and you get the **Indexed** badge. Then you import pull requests.

The PR list shows the familiar things (title, author, size), plus the **score** from the latest review, the **findings** by severity, and the **cost**: the sum of every run on that PR. You can see that the 16,000-line evals PR cost about 5 cents to review.

---

## 8. PR detail: Brief, Intent, Blast radius [2:00 · 13:00]

Open a PR. Before reading a single line of diff, you get three cards.

- **PR Brief:** one grounded model call that summarises the PR, gives a verdict, and lists **risk areas**, each with the files it touches. For example: metric versioning, high risk, in these four files.
- **Intent:** *why* the PR exists, with evidence. Today the evidence is the PR description, the commits and the linked GitHub issue. **The next step is Jira.** When a PR is linked to a Jira ticket, its summary and acceptance criteria become intent evidence too. The reviewer can then check "does this code do what the ticket asked", not only "is this code correct".
- **Blast radius:** which symbols this PR changes, who calls them, and which HTTP endpoints or cron jobs sit behind those callers. This uses the code index, with no LLM call. So it's free and deterministic.

---

## 9. Smart Diff [1:00 · 14:00]

The **Files changed** tab doesn't use GitHub's alphabetical order. It groups files by role, in the order a reviewer should read them:
1. **core logic** first, the substance of the change,
2. then **tests**, which prove it works,
3. then **wiring**: config, barrels, CI,
4. and finally **docs** and **boilerplate** (lockfiles, generated output, snapshots), which are collapsed by default.

The findings appear inline, on the exact lines they cite. From each finding you can **accept** it, **reject** it, or **turn it into an eval case**. Keep that last button in mind.

---

## 10. Findings and run history [1:30 · 15:30]

The **Agent runs** tab is the history. For each run you see:
- the agent and model,
- the verdict and score,
- the findings by severity,
- the duration and the cost, down to fractions of a cent.

Failures are visible too. Here's a security run that timed out after 15 minutes. We don't hide it; it gets its own status.

Accept and reject aren't just UI state. They're the feedback loop: an accepted finding becomes "must find" in evals, and a rejected one becomes "must not flag".

---

## 11. Agents, Skills, Conventions [2:00 · 17:30]

**Agents** are configurable reviewers. We ship four: General, Security, Performance and Test Quality. Each is a model, a system prompt and a set of skills, and you can create your own.

**Skills** are reusable review instructions: "breaking route change", "lethal trifecta" for LLM security, "missing corner cases". The preview shows exactly what the agent receives and how many tokens it adds to the prompt, about 470 tokens here. Each skill has versions and stats, so you can see how often its findings get accepted.

**Conventions:** DevDigest scans your repository and extracts the house style, each convention with evidence and a confidence score. For example, "always use async/await instead of `.then()` chains", seen in 84 sample files. You accept the ones you agree with, and one click turns them into a skill. Now your reviewers enforce *your* team's conventions, not generic best practice.

---

## 12. Multi-agent review [2:00 · 19:30]

One reviewer isn't enough, so we run several in parallel on the same PR. You get one column per agent, each with its own status, duration and cost. If one fails, the others still finish.

The interesting part is at the bottom: **"Where agents disagree"**. Findings from all agents are grouped by location. You can see that the General reviewer and the Test Quality reviewer both flagged SQL injection at `repository.ts:10`, while the Performance reviewer did not. Agreement raises confidence. Disagreement tells you exactly where a human should look.

This grouping is deterministic, with no extra LLM call.

---

## 13. Evals [1:30 · 21:00]

How do you know a prompt change made the reviewer better? With **evals**: a regression harness for reviewer agents.

Every eval case comes from a real finding you accepted or rejected. "Must find" means the agent has to report it; "must not flag" means it must stay quiet. For each run we measure:
- **recall:** did it find what it should?
- **precision:** did it avoid flagging what it shouldn't?
- **citation accuracy:** did it point at the right lines?

The Security reviewer here: recall 33%, precision 100%, citation accuracy 100%. It's honest and precise, but it misses things, so now I know what to work on. **Compare** puts two eval runs side by side, old prompt against new, with the prompt diff and per-metric deltas. Then you promote the winner.

This is the difference between prompt engineering and prompt guessing.

---

## 14. Export to CI [2:00 · 23:00]

Once an agent is good, put it in front of every PR. **Add to CI** is a four-step wizard: target, preview, configure, install.
- It opens a pull request in the target repository with a GitHub Actions workflow and the agent's config.
- You choose what fails the build, for example any CRITICAL finding. That decision is made by severity, in code, not by the model.

Two design decisions are recorded as ADRs:
- **ADR 0001:** we **poll** GitHub for results instead of receiving a webhook. The studio is local and usually not reachable from the internet, and polling means no public URL and no shared secret to leak. The result file coming back is treated as untrusted and validated: same commit, same repository, size-capped.
- **ADR 0002:** we ship the **whole runner bundle** into the repository, so CI doesn't depend on our servers or on a package registry.

---

## 15. MCP server [1:00 · 24:00]

The last integration: DevDigest is also an **MCP server**, so coding agents like Claude Code can use it as a tool. There are five tools:
- list agents,
- start a review,
- get findings,
- get the repo's conventions,
- get the blast radius.

So a coding agent can write code, ask DevDigest to review it, read the findings and fix them before a human ever sees the PR. The five tool definitions cost about 1,700 tokens of context. We measured that and keep it under a test budget.

---

## 16. Onboarding tour [0:30 · 24:30]

A small bonus: an **onboarding tour** for new joiners, generated from the code index. It covers architecture, critical paths, how to run it locally, a reading path ordered by how central each file is, and first tasks taken from real open findings.

---

## 17. LIVE DEMO [8:30 · 33:00]

*(Switch to the browser. Run-sheet below. If anything fails, go back to slides 7–14: they are the same flow as screenshots.)*

**Before the talk:**
- `./scripts/dev.sh --no-seed` is running, and http://localhost:3000 is open, logged in.
- The OpenRouter key is valid. Check in Settings that the API key shows as set.
- One open PR is imported. Use `Pereplut/dev-digest` #31, or PR #6 on the export-service branch with the planted bugs.
- Browser zoom is at 125%, and notifications are off.

**Run-sheet:**
1. **[1 min]** Open the PR list and point at the score, findings and cost columns. Open PR #6.
2. **[1.5 min]** On Overview, walk through the Brief verdict and risk areas, then Blast radius.
3. **[2 min]** Click **Run Review**, tick **Performance Reviewer** and run it (about 15–20 seconds on PR #6; Security timed out on this PR before, so avoid it live). While it runs, open **Files changed** and show the Smart Diff groups and the inline findings from earlier runs. Click **Accept** on one finding.
4. **[1 min]** Back in **Agent runs**, the new run appears. Show its cost and open its **trace**, which shows the exact prompt with untrusted content fenced.
5. **[1.5 min]** Click **Multi-Agent Review**, open an existing run and scroll to **Where agents disagree**.
6. **[1 min]** Open **Agents → Security Reviewer → Evals** for the metrics, then **CI → Add to CI** to show the wizard steps. Don't click Install.
7. **[0.5 min]** Wrap up: "Everything you saw cost less than a cent."

*If the live log shows `Intent skipped: AppError: OPENAI_API_KEY is not configured`: "Intent derivation is the one part I haven't implemented for this setup, so the review runs without it. The Jira-based intent on the roadmap replaces it."*

*Fallback: if the live run is slow, don't wait for it. Continue with step 3's existing findings and come back to it at step 4.*

---

## 18. How it was built [2:00 · 35:00]

A quick word on *how* this was built, because the process is half the story. DevDigest was built with Claude Code, using a strict five-phase workflow and a chain of specialised subagents.

1. **Initiation:** a **researcher** agent settles the facts first: how the code actually works, and what the library docs actually say.
2. **Planning:** a **spec-creator** writes a spec with testable acceptance criteria in EARS format ("WHEN … the system SHALL …"). A script checks its structure, and **only a human approves it**. Then an **implementation-planner** turns the approved spec into a plan: files, layers, tests and verification commands.
3. **Implementation:** the **implementer** writes code and tests.
4. **Validation:** the **plan-verifier** goes first and checks every plan step against the diff. Then, in parallel, the **architecture-reviewer**, `/code-review` and the **test-writer** run.
5. **Completion:** **doc-writer** moves the durable explanation into `docs/`.

There are 22 specs so far, each with a phases log. Two hard gates stop shortcuts:
- a **spec scope hook**, so the spec agent can only write into `specs/`,
- a **pr-self-review gate**, so `git push` and `gh pr create` are blocked until a review with no CRITICAL findings covers the exact diff.

---

## 19. Engineering quality [1:00 · 36:00]

Every package has its own test suite and its own GitHub Actions workflow with path filters:
- client tests in jsdom,
- server unit tests, plus integration tests against a real Postgres in testcontainers,
- review-engine tests with a stubbed LLM, so they're free and deterministic,
- MCP protocol tests,
- browser end-to-end flows on a hermetic stack with seeded data and no LLM calls.

The architecture rules are enforced by tooling, with a dependency-cruiser on MCP and an architecture reviewer on every change, not just written down.

---

## 20. INSIGHTS.md: how the project remembers [2:00 · 38:00]

I mentioned INSIGHTS.md. It's what I'd most recommend stealing for your own projects.

**What it is:** an append-only log of non-obvious lessons, one file per package. Each entry has a date, a tag (fix, tool, dependency, LLM behaviour, measured fact, oddity) and mandatory `file:line` evidence. It's not documentation of how things are; it's a record of *what surprised us*.

**How it's implemented:**
- **Write.** The `engineering-insights` skill records a finding the moment it's confirmed, in the INSIGHTS.md of the package being worked on.
- **Trigger.** A Claude Code hook on the first prompt of every session wraps up the previous session if it forgot to, then starts the read step.
- **Route.** `scripts/insights-for.sh` reads the evidence paths of every entry and returns only the entries that cite the files you're about to touch, plus the titles of everything else, so nothing is hidden. We measured it: reading everything cost 22,000 to 44,000 tokens per task, and routed it's 5,000 to 10,000.

**Three real lessons from the log:**
1. **Grounding looped over a model-controlled number.** The model supplied a line range, and the gate iterated over it. A malicious or broken response could make it spin. The lesson: treat LLM output as untrusted input, even inside your own pipeline.
2. **One unpriced call makes the whole run's cost unknown.** That's deliberate: never show a number that's quietly too small.
3. **A "read-only" shell allowlist wasn't read-only.** `find` and `rg` can execute arbitrary programs. It took seven rounds of blacklisting flags before we narrowed the allowlist instead.

---

## 21. Roadmap [1:00 · 39:00]

What's next:
- **Jira-enriched intent:** link a PR to its Jira ticket so the reviewer checks the code against the ticket's acceptance criteria.
- **Project context folder:** feed architecture decisions and specs into the reviewer, so it knows *why* the code looks the way it does.
- **Eval compare and promote**, fully in the UI.
- **Persistent reviewer memory**, per-agent performance dashboards and a weekly digest.
- And the big one: **team mode**, hosted on a company server. I'll leave that for the questions, because I'm sure someone will ask.

---

## 22. Questions [Q&A · ~20 min]

Thank you. Questions?

---

# Q&A preparation

## Q1. "How do we make this a shared service for the company, not a local tool for one person?"

**Short answer:** the architecture was built for this. The local mode is one implementation of a set of interfaces, not a hard-coded assumption.

**What's already in place (true today, in the code):**
- **Tenancy in the schema.** There are `users`, `workspaces` and `workspace_members` tables with `owner`/`member` roles (`server/src/db/schema/core.ts`). Repositories, agents, skills and runs all carry a `workspace_id`.
- **Workspace scoping on every request.** Each request resolves `getContext(req)` to `{workspaceId, userId}` (`server/src/modules/_shared/context.ts`), and every module uses it.
- **Auth is a port.** Today it's `LocalNoAuthProvider`, which always returns the single seeded user and the default workspace (`server/src/adapters/auth/local.ts`). A real provider replaces one class; call sites don't change.
- **Secrets are a port.** Today `LocalSecretsProvider` keeps them in `~/.devdigest/secrets.json` (mode 0600) with an env fallback. A vault-backed provider would be a drop-in replacement.
- **Safe by default.** The API binds to `127.0.0.1`. If you bind it to anything else, it logs a loud warning that there is *no authentication*, and that anyone who can reach it can read traces, overwrite API keys and trigger paid runs (`server/src/server.ts:33`). So today, please don't put it on a shared server as-is.

**The path to a hosted service:**
1. **Deploy:** containers for the API and web, with managed Postgres 16 + pgvector, behind a reverse proxy with TLS.
2. **Auth provider:** OIDC SSO (next question).
3. **Teams:** a workspace per team or department, and `workspace_members` for membership.
4. **Secrets:** a vault provider (HashiCorp Vault, AWS Secrets Manager, Azure Key Vault), with LLM keys per workspace.
5. **Workers:** reviews run in-process today. For many users, move the run executor onto a job queue with separate workers, and keep repository clones on a shared volume or per worker.
6. **Budgets:** costs are already recorded per run, so per-team monthly LLM budgets and alerts are mostly a reporting job.
7. **Data residency:** pick the LLM provider per workspace. That can mean an EU-hosted endpoint or a self-hosted model behind a compatible API, so the provider adapter barely changes.

## Q2. "How would authentication work?" (and follow-ups)

- **Which login?** OIDC SSO against the company identity provider (Entra ID / Azure AD, Okta, Keycloak, Google Workspace). Users log in with their normal company account. Map IdP groups to workspaces or teams.
- **Why not just GitHub login?** It's possible, and attractive: with a **GitHub App** installation, repository access would mirror GitHub permissions exactly. A reasonable design is SSO for identity, plus a GitHub App per organisation for repository access, instead of one personal token for everyone.
- **What does the session look like?** An HTTP-only session cookie for the web app, validated by a Fastify `onRequest` hook on every route. The new `AuthProvider` reads the user from that session. Service and MCP clients use scoped API tokens.
- **Roles?** `owner`/`member` already exist. Extend them to admin, reviewer and viewer. For example, only admins can change agent prompts or install CI, and viewers can read findings.
- **Per-user GitHub tokens?** Yes. Today there is one `GITHUB_TOKEN`. In team mode, the GitHub App's installation tokens are short-lived and scoped to the repositories.
- **Audit?** Who ran a review, who accepted or rejected a finding, and who changed an agent's prompt. Runs and findings already store timestamps; we'd add the user ID.
- **The MCP server?** Its Streamable HTTP transport would need bearer-token auth. The stdio transport stays local.
- **What about the CI side?** It already works without our server: the runner runs in GitHub Actions with the repository's own secrets, and the studio pulls results (ADR 0001). That stays the same in hosted mode.

**Be honest:** none of the team mode is shipped. It's a design that the current interfaces make cheap.

## Q3. "Will the Intent card read Jira?"

Yes, that's planned. Today intent evidence comes from the PR description, commits and the linked GitHub issue *reference* (`server/src/modules/reviews/intent.ts:115-120`). Next:
- detect the Jira key in the branch name, PR title or body (for example `PAY-123`),
- fetch the ticket through a Jira adapter: summary, description, acceptance criteria, status,
- add it as intent evidence, fenced as untrusted content like everything else in the prompt.

The reviewer can then flag "the ticket asks for X; the diff does not implement X".

## Other likely questions
- **What leaves my machine?** Only the PR data fetched from GitHub, and the prompt sent to the LLM provider you configure. There's no DevDigest cloud.
- **How much does it cost?** About half a cent per agent run on DeepSeek V4 Flash. That's 40 cents for 80 runs over 19 PRs and about 148,000 changed lines. Claude costs more per run, and you choose per agent.
- **False positives?** The grounding gate removes made-up locations. Accept/reject feeds the evals, and precision is measured per agent. Multi-agent disagreement shows where to look.
- **How does it compare with Copilot review or CodeRabbit?** Those are hosted products. DevDigest is self-hosted and model-agnostic, prompts and skills are fully editable, it has an eval harness for your own reviewers, and costs are visible per run.
- **Which models?** Any model on OpenRouter, or Anthropic directly, chosen per agent.
- **Large PRs?** The prompt includes a token-bounded repo map. A 16,000-line PR was reviewed for about 5 cents in total across its runs.
