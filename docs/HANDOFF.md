# Handoff

For the next session in this repo. Branch: `main`; 3.0.0 is on npm (2026-12-23). Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`. An unquoted flag variable doesn't split in zsh, so pass that flag literally.

## Releasing

- **Ask before tagging or publishing.**
- To release: check `scripts/check-changelog.sh v<version>`, tag the tip, push the tag; `release.yml` waits for green CI
  on that commit.

## How to work here

- Ladle in a worktree answers 403, because its `node_modules` is a symlink out of Vite's allow list. Serve it with
  `ladle serve --viteConfig <file>` and `server.fs.strict: false`; Playwright then reuses it on port 61000.
- A hook refuses `tsc`, and more than one test file, on this machine. One file runs with `npx vitest run <file>`; the rest
  goes through `onto do --kind test --task <name> --about "..." --expect 4m -- sh -c '...'`, and the suite through `onto test`
  (about six minutes).
- jsdom has no `setPointerCapture`; a test that loses capture must stub it on the element first.
- To compare the store before and after a change, use `scripts/compare-stores.mjs` (its header says how). 50,000
  operations take about six seconds. A sixth argument throttles the store and compares both trees and host layouts.
- `onto do` and `onto test` sync the working tree as it stands, uncommitted edits included, and two can run at once on
  different nodes.
- This checkout is under `~/src`, so a filename regex of `.*/src/.*` matches `e2e/` too. Exclude `e2e`, `dev`, and
  `scripts`, as the two newest rules do.
- jsdom reports `overflowY: visible` under the `overflow` shorthand. A test that needs a clip sets `overflowY`.
- A GritQL filename regex must use `(?:...)`. A plain group makes the plugin error, which the lint reports only as info.
- `compare-stores.mjs` needs `git archive <before> src` bundled with rolldown, per its header. It registers no floating
  strategy and sets no `zoom`, so it can't see those.
- Don't print a vitest `--reporter=dot` log: it is one enormous line. Write it to a file and grep.
- A story that splits a pane needs a `group` entry in its chrome, or the group draws nothing.
- `AGENTS.md` at the root is untracked and is not from this work. Leave it.
- Merge to `main` in small pieces, each with a green `onto test`. Landing takes about eight minutes of suite, and `main`
  often moves in that time. What worked: merge `main` into the branch, then one background command that runs
  `onto test --priority 1`, retries on "403 Forbidden … busy", and on green fast-forwards `main` if it has not moved.
  Brief git processes take the worktree's `index.lock`: retry, don't delete it.
- `cmd | tail -N` hides failures above the cut: biome once exited nonzero for several commits behind one. Read the exit code.
- A doc example that calls library APIs wants a test that runs it, as `src/collapse-pattern.test.ts` does; one once called
  an API that doesn't exist.

## Ruling scour defects

A `fix` ruling is only in the plan until a fix run takes it, and queueing one (`scour fix add <area>`) waits for the
maintainer to ask.

What awaits a ruling: `node $S scour rule --config .skulkr/config.mjs`. Delves keep filing while they run, so each
round rules what is listed when it starts. The live ledgers are `~/.local/state/skulkr/windease/scour/<area>/ledger.json`,
not the repo's `.skulkr/scour/` copies.

Method: a background general-purpose agent per one to three areas gets "Read
`scripts/scour-guided/ruling-brief.md` and follow it exactly. Your areas: …" and returns a table.
Record each `fix`/`dismiss`/`fixed` line with `node $S scour rule <area> <ids…> <ruling> --why "…"`
(ids as separate arguments; each call commits `.skulkr/scour/rulings.jsonl` on `main`). Bring
`question` lines to Mike with AskUserQuestion, recommendation first, and record his call as `fix`
with a why that starts "Maintainer ruled (<date>):". When a defect repeats an earlier ruling's
fix, say "batch with <area> Dn" in its why.

Asks can also go on the rulings form (https://claude.ai/artifact/LPoD5q9KPHGmNDNksDoVAd); ingest answers with `db_list`
collection `answers`. Every card is answered and recorded (2026-12-17). A held defect has no ruling: rule it with its card's answer.

## Decided in conversation, not in the code

- **Choices made while building transactions:**
  - A loop stopped by `event-loop` still delivers the owed `transaction.end`, or a history listener would never record again.
  - A turn's frame is written without a transaction, since it cannot fail; a finished turn gets one.
  - A drop refused at commit emits no begin/end pair (it used to emit an empty one).
  - `flushNow` from a policy is refused too, since it runs subscribers.
  - A placement owner that a listener locks, moves or replaces mid-drag is still skipped, as a test on `main` already required.
  - `container-host/placement.ts` keeps its rechecks: owners run inside the transaction and may write.
- **Delves review with Codex** in every skulkr project (skulkr's default since `skulkr@5336fe1`);
  matchers and fixers still run on Claude. windease's lanes say `codex` too.
- **windease's scour areas have names** (`.skulkr/scour/names.json`), e.g. `core.store`,
  `layout.grid`, `stories.helpers`, each prefixed with its partition area so tier rules still cover
  it.
- **`scour cut <areas…>` replaces the delve queue** and starts a drain if none runs. To pause, use
  `scour pause` (added in skulkr `skulkr@b68ec66`), not killing processes; killing drops the running areas
  from the queue.
- windease is registered in `~/.config/skulkr/tenants.json` **read-only**, so the skulkr service
  never starts a round on its own; making it live is Mike's call. The `stories` areas are on the
  **low** tier, kept in skulkr's state directory.

## To confirm with Mike

- Hybrid drives in skulkr (`skulkr@57b0aaf`): `--experiment` keeps a drive to one area; bare `drive` widens a small top
  area too; a hybrid group goes before a big area.
