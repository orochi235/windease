# Handoff

For the next session in this repo. Branch: `main`; 3.1.0 is on npm (2026-12-31). Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .scour/config.mjs`. An unquoted flag variable doesn't split in zsh, so pass that flag literally.

## Where things stand (2027-01-01)

- **Pushed today, through 1ea684b68:** every area that was on the fix queue, and the 3.2.0 notes. CI and the three-engine
  run were green there. Mike said "ok" to pushing that batch once the suite passed, and to nothing after it.
- **Waiting on Mike: whether to push what is on local `main` above 1ea684b68.** That is fix run 737 (`layout.turn-zoom`), the
  record of run 733, and 30f59a129, which stops a "ResizeObserver loop" error from `<Workspace>` in WebKit. The whole
  gate passed at 30f59a129, with the workspace specs in WebKit and Firefox too. Anything newer came from a drain and is untested.
- **`## Unreleased` in the changelog is written as 3.2.0,** with a 3.2.0 migration note in the README for each breaking
  change. Fix runs add loose lines above its headings: sort those into place before a push or a release.
- **`skulkr fix land` exits 0 when it leaves a branch out.** Read its log for "left out". To land one by hand, merge its
  `scour<N>-…` branch, fast-forward `main`, then `skulkr fix record`, which needs the merge lock and can wait minutes.
- **Keep the exit code of a fleet job** (`r=$?; …; exit $r`). A trailing `grep` hid a failed browser test today.
- **To run the gate faster,** send `onto do` jobs in parallel: lint and types, `vitest run --shard=1/2` and `2/2`, and two
  Playwright shards, each with `--only <node>`, since every browser job needs port 61000 to itself.
- **To check one spec on a Linux runner,** push the branch and run the `E2E probe` workflow on it. It always reports success: read the
  counts in its log. A Mac can pass what Linux fails.
- **Fix what turns up** instead of putting it off; the maintainer wants a very good reason to defer a fix.
- **`npx playwright test --project webkit <files>` reads the files as projects.** Write `--project=webkit`. Browser runs go through
  `onto do --gui`, never on this machine, scripts included.
- **`main` moves by itself.** A skulkr fix drain and triage drain run on this repo and commit to local `main`. The maintainer okayed pushing
  the build fix and the 2026-12-30 push, not the ledger commits that keep arriving: read `git log --oneline @{u}..HEAD` and ask
  before pushing. A batch cut before 30dcd009 (the TS4076 fix) fails to build until it merges `main`.

## The Sonnet delve trial, done (2026-12-31)

- **Result:** Sonnet cost $0.91 per new defect and `gpt-6.2-sol` $0.35, over the eight areas where both have passes. Sonnet's were mostly
  low severity (4 medium of 34; Sol 30 of 45). Twelve of the 34 were read against the code, every medium among them, and all held up.
  dnd_1 and dnd_2 don't compare cleanly: Sol's passes there came before the drag engine moved out of them. Without them it is $0.88 against $0.34.
  Sonnet went second, which counts against it by an amount the trial can't show. The table: `node $S experiment show models --config .scour/config.mjs`.
- **Its 34 new defects are triaged** (2027-01-01), and the fix queue is empty. Ledgers from before the trial:
  `~/.local/state/skulkr/windease/sonnet-trial-before/`.
- **Quota.** PW is held at 99% of its week (Mike, 2027-01-01), set with `guv cap`, which skulkr reads. If it reaches 99%, ask him before
  `skulkr quota resume PW`. Never `--metered`.
- **skulkr's CLI work is on its `main`** (8a1ac533), pushed: `--sources claude:sonnet`, `--at-once`, `--now --dry`, `experiment show models`.
  Windease's drains were restarted on it at 22:35.
- **Every scour area has a name now** (c0d5ea290): `dnd_1` is `dnd.controller`, `drag-engine_1` is `drag-engine.accept`. The old ids, this
  section's included, still resolve; `.scour/ledgers/names.json` lists them. `react.dnd_1` was cut first, into `react.dnd.provider` and
  `react.dnd.handle`. To rename with drains up: pause, `skulkr area halt` a running delve, save the orders, `clear` both queues so the drains end, then put the orders back.

## Releasing

- **Ask before tagging or publishing** the next one. To release: check `scripts/check-changelog.sh v<version>`, tag the
  tip, push the tag. `release.yml` waits for CI and a three-engine run at that commit; the tag push starts its own
  three-engine run, which takes about 25 minutes. If the job gives up waiting, `gh run rerun <id> --failed` once it is green.
- The tagged commit has to carry the version: `package.json`, `package-lock.json` (twice), `VERSION` in `src/index.ts`, and the
  changelog heading. Edit them by hand, since `npm version` pushes. Remove plain fix lines from `Unreleased` first.
- npm can take several minutes to serve a version after the publish step reports success.

## How to work here

- A hook refuses `tsc`, and more than one test file, on this machine. One file runs with `npx vitest run <file>`; the rest
  goes through `onto do --kind test --task <name> --about "..." --expect 4m -- sh -c '...'`, and the suite through `onto test`
  (about six minutes).
- `onto do` and `onto test` sync the working tree as it stands, uncommitted edits included, and two can run at once on
  different nodes.
- Don't print a vitest `--reporter=dot` log: it is one enormous line. Write it to a file and grep.
- `AGENTS.md` at the root is untracked and is not from this work. Leave it.
- Merge to `main` in small pieces, each with a green `onto test`. Landing takes about eight minutes of suite, and `main`
  often moves in that time. What worked: merge `main` into the branch, then one background command that runs
  `onto test --priority 1`, retries on "403 Forbidden … busy", and on green fast-forwards `main` if it has not moved.
  Brief git processes take the worktree's `index.lock`: retry, don't delete it.
- `cmd | tail -N` hides failures above the cut: biome once exited nonzero for several commits behind one. Read the exit code.
- One local command that mixes vitest with other test runs is refused: send each to `onto do` as its own job.
- `npx biome check` run inside a worktree crawls. Use `biome format --write <files>` there and lint on the fleet.
- `.playwright-mcp/drop-compare/` (gitignored, in the main checkout) runs two versions of the drop-intent hook over real containers
  in Chromium and compares their answers. Its paths assume one level up.

## Ruling scour defects

A `fix` ruling is only in the plan until a fix run takes it, and queueing one (`skulkr fix add <area>`) waits for the
maintainer to ask.

What awaits a ruling: `node $S question ls --config .scour/config.mjs`. Delves keep filing while they run, so each
round rules what is listed when it starts. The live ledgers are `~/.local/state/skulkr/windease/scour/<area>/ledger.json`,
not the repo's `.scour/ledgers/` copies.

Method: a background general-purpose agent per one to three areas gets "Read
`scripts/scour-guided/ruling-brief.md` and follow it exactly. Your areas: …" and returns a table.
Record each `fix`/`dismiss`/`fixed` line with `node $S defect rule <area> <ids…> <ruling> --why "…"`
(ids as separate arguments; each call commits `.scour/ledgers/rulings.jsonl` on `main`). Bring
`question` lines to Mike with AskUserQuestion, recommendation first, and record his call as `fix`
with a why that starts "Maintainer ruled (<date>):". When a defect repeats an earlier ruling's
fix, say "batch with <area> Dn" in its why.

Asks can also go on the rulings form (https://claude.ai/artifact/LPoD5q9KPHGmNDNksDoVAd); ingest answers with `db_list`
collection `answers`. Every card is answered and recorded (2026-12-17). A held defect has no ruling: rule it with its card's answer.

`skulkr fix land` with several areas starts one process each. For areas that share a branch, one lands them all and the others
exit 1 with "another skulkr scour is working on"; read the winner's log.

- **`skulkr delve order <areas…>` replaces the delve queue** and starts a drain if none runs. To pause, use
  `skulkr delve pause` (added in skulkr `skulkr@b68ec66`), not killing processes; killing drops the running areas
  from the queue.
- windease is registered in `~/.config/skulkr/tenants.json` **read-only**, so the skulkr service
  never starts a round on its own; making it live is Mike's call. The `stories` areas are on the
  **low** tier, kept in skulkr's state directory.
