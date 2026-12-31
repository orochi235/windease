# Handoff

For the next session in this repo. Branch: `main`; 3.0.0 is on npm (2026-12-23). Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`. An unquoted flag variable doesn't split in zsh, so pass that flag literally.

## Next (2026-12-30)

- **The next nightly is the check on the Firefox focus tests** (09c9072a): `gh run list --workflow e2e-engines.yml`. Every nightly on
  `main` from 2026-12-27 to 2026-12-30 failed, the last one started before the fix.
- **`scour551-tear-b1` still holds eight tear fixes `main` lacks** (`tear` D32, D34 to D39, D41). skulkr left it out of its batch and no
  later run redid them. It conflicts with `main` in `strategy-calls.ts`, `participants.ts`, `tear/{departure,float,hosts}.ts` and the
  changelog. `scour542-group-b1` holds nothing: run 562 fixed the same 20 defects. Neither branch is deleted.
- **This checkout's `node_modules` is behind the lockfile**: Playwright 1.64.1 (Firefox 157) against 1.66.1 (Firefox 162). Firefox 157
  hides the F6 failure, and under Playwright it moves focus before a microtask runs, so the Tab tests fail there for another reason.
  Run `npm ci` when no skulkr drain is using it, before trusting a local Firefox run.
- **`main` moves by itself.** A skulkr fix drain and triage drain run on this repo and commit to local `main`. The maintainer okayed pushing
  the build fix and the 2026-12-30 push, not the ledger commits that keep arriving: read `git log --oneline @{u}..HEAD` and ask
  before pushing. A batch cut before 30dcd009 (the TS4076 fix) fails to build until it merges `main`.

## Releasing

- **Ask before tagging or publishing** the next one. To release: check `scripts/check-changelog.sh v<version>`, tag the
  tip, push the tag. `release.yml` waits for CI and a three-engine run at that commit; the tag push starts its own
  three-engine run, which takes about an hour. If the job gives up waiting, `gh run rerun <id> --failed` once it is green.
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

What awaits a ruling: `node $S question ls --config .skulkr/config.mjs`. Delves keep filing while they run, so each
round rules what is listed when it starts. The live ledgers are `~/.local/state/skulkr/windease/scour/<area>/ledger.json`,
not the repo's `.skulkr/scour/` copies.

Method: a background general-purpose agent per one to three areas gets "Read
`scripts/scour-guided/ruling-brief.md` and follow it exactly. Your areas: …" and returns a table.
Record each `fix`/`dismiss`/`fixed` line with `node $S defect rule <area> <ids…> <ruling> --why "…"`
(ids as separate arguments; each call commits `.skulkr/scour/rulings.jsonl` on `main`). Bring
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
