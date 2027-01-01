# Handoff

For the next session in this repo. Branch: `main`; 3.1.0 is on npm (2026-12-31). Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .scour/config.mjs`. An unquoted flag variable doesn't split in zsh, so pass that flag literally.

## Where things stand (2026-12-31)

3.1.0 shipped with every engine green, and nothing from it is left over. The next change that needs a changelog line starts a new
`## Unreleased` section.

- **To check one spec on a Linux runner,** push the branch and run the `E2E probe` workflow on it. It always reports success: read the
  counts in its log. A Mac can pass what Linux fails.
- **Fix what turns up** instead of putting it off; the maintainer wants a very good reason to defer a fix.
- **`npx playwright test --project webkit <files>` reads the files as projects.** Write `--project=webkit`. Browser runs go through
  `onto do --gui`, never on this machine, scripts included.
- **`main` moves by itself.** A skulkr fix drain and triage drain run on this repo and commit to local `main`. The maintainer okayed pushing
  the build fix and the 2026-12-30 push, not the ledger commits that keep arriving: read `git log --oneline @{u}..HEAD` and ask
  before pushing. A batch cut before 30dcd009 (the TS4076 fix) fails to build until it merges `main`.

## In flight: landing PaneStrip, the Sonnet delve trial, and skulkr's CLI (2026-12-31, evening)

`$T` below is `/private/tmp/claude-501/s/226701317078/scratchpad`. Copy what matters out of it: a reboot can clear it.

### 1. Land `land-pane-strip`

Mike, about 19:00: "we have anything to merge?", then "ok" to: review it, fix what turns up, run the full suite, land it on local `main`.

- The branch is checked out in `.worktrees/grip-touch-claim` (an old name; the `grip-touch-claim` branch itself is merged and can go).
  It is `origin/claude/pane-strip` with `main` merged in and three bugs fixed. The cloud branch was not touched.
- `onto test` ran on it: `$T/suite2.log`, its exit code on the last line of the task's output. Green means fast-forward local `main`.
  **Ask before pushing.**
- WebKit failed three arrow-key scroll specs there (`strip-oversize:11`, `strip-seam-reach:99`, `strip-sticky:33`); everything else
  in WebKit and Firefox passed. The same specs were sent to plain `main` on the same node: `$T/webkit-main.log`. If `main` fails them too, they
  don't block the landing, but find out why. If `main` passes, the branch broke something.

### 2. The Sonnet delve trial

Mike, about 19:15: "can we try running 10 areas' worth of delves using sonnet?"; then "make sure we get cost figures too; i want to see
how this stacks up with gpt sol". He chose three passes an area, on the PW account.

- **The number:** dollars per new defect, Sonnet against `gpt-6.2-sol`, on the same areas. Each ledger's `occasions` hold `model`, `costUsd`, `minutes`
  and `findings`; a defect's `firstOccasion` says which pass found it first. Ledgers:
  `~/.local/state/skulkr/windease/scour/<area>/ledger.json`. Copies from before the trial: `$T/before/<area>.json`.
- Areas: dnd_1, dnd_2, drag-engine_1, drag-engine_2, container-host_1, store_1, react.container, core.part2_2, core.part2_3,
  layout.floating-gridcells. Tagged `sonnet-vs-sol-2026-12-31`; the tag's `fromPass` is the first Sonnet pass.
- Three detached lanes run `$T/sonnet-delves.zsh`, one area after another. Progress: `$T/delves/done.txt` and `$T/delves/<area>.log`. Ten lines in
  `done.txt` is the end; an exit code other than 0 means that area needs another look.
- Sonnet comes from a private agents file, `SKULKR_TENANT_AGENTS=$T/agents`, so the shared table still says Codex.
- **Compare fairly.** Later passes find fewer new defects, so set Sonnet's three against Sol's last three on the same area, not Sol's
  average. Ledgers keep old passes with no `model`; count only those marked `gpt-6.2-sol`. drag-engine_1 and _2 have no passes of their own, so they
  have no Sol figure. Say how many of Sonnet's findings were already known, and whether the new ones hold up when read.
- **Quota.** PW is held at 90% of its week (Mike's own setting). He was told 80% and that it was already held, which was wrong, and said
  "lift the hold" on that footing. If it reaches 90%, ask him again before `skulkr quota resume PW`. Never `--metered`.
- Triage is automatic for windease, so finished areas may queue Opus triage jobs on PW as well.

### 3. skulkr's CLI and dashboard

Mike, about 19:20: "feel free to modify scour to make the cli dx better"; and "also the tags in the top widget should say sonnet, sol or opus
instead of codex/claude". Nothing is written yet. Worktree: `~/src/skulkr/.worktrees/cli-delve-models`, branch `cli-delve-models`, cut from its `main`.
Read that repo's `CLAUDE.md` first: live runs import its `main` checkout as they go, and other sessions work in it.

- **Tags:** the dashboard's top widget names a live job by harness (codex, claude). It should name the model: sonnet, sol, opus.
- **`--sources claude:sonnet`:** a model for one run, where today it takes a private agents file. `sourceConfigOf` in `src/delveJobs.mjs` gives a source its
  row, and `optsFrom` in `src/cli/overLedgers.mjs` reads the flag. The ledger's `source` should stay the harness, since prices and
  estimates group by it, and the queue saves source names in `delve-sources.json`.
- **`--passes N --force` over several areas:** refused by the check in `src/stages/table.mjs`, and `runAreas` in `src/run.mjs` drops the value for `--by finish`.
- **`--dry` with `--now`:** refused; it should print the areas, model, account, and passes.
- **Areas at once under `--now`:** there is no flag, so the trial runs three processes by hand.
- **Cost by model:** something like `experiment show models`, so the comparison above is a command.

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
