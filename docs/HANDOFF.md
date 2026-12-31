# Handoff

For the next session in this repo. Branch: `main`; 3.0.0 is on npm (2026-12-23). Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`. An unquoted flag variable doesn't split in zsh, so pass that flag literally.

## Next: 3.1.0 (2026-12-31)

What the maintainer asked for, 2026-12-31: "pull and push. are we in a decent place to release 3.1?", "clean up the changelog. let's
stop listing simple fixes there", "we're not releasing another fucking major", "don't pause the drain", "yes to making it faster",
and "actually do all of those things" (split the engines workflow, run the three-engine suite on current `main`, and look into its
`zoom-frame` and WebKit `desktop` failures).

The number to move is failures in the three-engine suite, which `release.yml` waits on: 82 at defdc82fa (2026-12-31 nightly). Read it
with `gh run list --workflow e2e-engines.yml`, then `gh run view <id>`.

- **Two branches wait to land on `main`.** Neither is landed. Each has a worktree of its name under `.worktrees/`.
  - `e2e-engines-split` (pushed) gives each engine its own runner. Its trial run is 53030215036, on `main` as it stood that afternoon
    without the fixes below, so its WebKit and Firefox `view-dom` failures are expected. Land it if the three jobs ran in parallel.
  - `overflow-probe-scroll` (local) holds two WebKit fixes and a test fix. Asking which margin wins set the generated margin to 0,
    and WebKit clamped the scroll, so hovering a desktop shifted its windows; and fitted font-relative spacing jumped to its end
    value during a font transition. `view-dom.spec.ts` measured over too short a span for Firefox's 1/60 px rounding.
- **What was checked for `overflow-probe-scroll`.** Unit tests pass. The margin fix passed all 14 of the nightly's WebKit failures in a
  local run. The font fix had not run in a browser when this was written. Logs: `.playwright-mcp/overflow-webkit.log` and
  `overflow-firefox.log` end in `exit N`; the merge gate (`onto test`) went to `/private/tmp/claude-501/s/509594515903/scratchpad/gate.txt`.
  Rerun whatever has no result.
- **`zoom-frame` in Firefox** (66 of the 82) was `ZoneShell` throwing and unmounting the page. The Container case renders on `main` on
  a Mac; the Linux run above is what confirms it. If it still throws there, `.playwright-mcp/engines-repro.mjs` prints the error.
- **After both land,** run the suite on the merged commit. Pushing `main` needs the maintainer's word: the earlier push was for
  that moment. A tag names one commit, so the drain can keep running; the commit needs its own green CI run.
- **Before tagging,** remove any plain fix lines that fix runs already under way added to the changelog's `Unreleased`.
- **`npx playwright test --project webkit <files>` reads the files as projects.** Write `--project=webkit`. Browser runs go through
  `onto do --gui`, never on this machine, scripts included.
- A Ladle of ours may still be up on port 61007.
- Scour questions D340, D343, and D346 on `core.part1_4` await a ruling. D346 leaves undo's cursor out of step after a rollback.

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
