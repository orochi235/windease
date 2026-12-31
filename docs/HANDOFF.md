# Handoff

For the next session in this repo. Branch: `main`; 3.0.0 is on npm (2026-12-23). Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`. An unquoted flag variable doesn't split in zsh, so pass that flag literally.

## Next (2026-12-30)

- **`main` was pushed on 2026-12-30 with Mike's okay**, and its CI passed. Later ledger commits need asking again.
- **The nightly's four Firefox focus failures were the tests, not the library.** Firefox makes Ladle's scrolling `<main>` a tab stop,
  which took the Tab in `focus-settle.spec.ts`; and Firefox 162's own F6 takes focus off the page, which `focus-policies.spec.ts` now
  holds off in both modal tests. Fixed on `main` (09c9072a) and pushed; both specs pass in all three engines on Linux. The next
  `gh run list --workflow e2e-engines.yml` is the full check.
- **Fix runs 607 and 632 landed by hand on 2026-12-30**, each after one type-error repair; the combined tree passed `onto test`.
- **`scour551-tear-b1` still holds eight tear fixes `main` lacks** (`tear` D32, D34 to D39, D41). skulkr left it out of its batch and no
  later run redid them. It conflicts with `main` in `strategy-calls.ts`, `participants.ts`, `tear/{departure,float,hosts}.ts` and the
  changelog. `scour542-group-b1` holds nothing: run 562 fixed the same 20 defects. Neither branch is deleted.
- **This checkout's `node_modules` is behind the lockfile**: Playwright 1.64.1 (Firefox 157) against 1.66.1 (Firefox 162). Firefox 157
  hides the F6 failure, and under Playwright it moves focus before a microtask runs, so the Tab tests fail there for another reason.
  Run `npm ci` when no skulkr drain is using it, before trusting a local Firefox run.

## Grips claim a touch on press (2026-12-30, branch `grip-touch-claim`)

Mike, 2026-12-30 evening: "let's run through the open skulkr questions and see if any can be settles"; then "look at the grips and
see if we should change anything"; then "yes, build it with the listener on the grip"; and, mid-build, "will this actually yield
net-negative loc?" **The number it moves:** source lines, which must fall. Read it with
`git diff --shortstat main...grip-touch-claim -- src ':!*.test.ts*'` once committed.

- **Built and tested, waiting on Mike to say commit and merge.** All of it is staged, uncommitted, in `.worktrees/grip-touch-claim`.
  `onto test` passed there: lint, typecheck, unit, and Chromium. If this section is on `main`, that is done.
- **`main` has moved since the branch was cut**, so merge it in and run `onto test` again before landing. Expect conflicts only in the
  changelog and README.
- **Why, and what not to bring back:** "A boxless grip claims its touch on press" in `decisions.md`.
- **Not tested on Safari or Firefox**, where no tool here can send a real swipe. Try an inline handle on an iPhone before 3.1.0.
- `touchScroll: 'hold'` still keeps its listener on the window. It was left alone, not overlooked.
- **The skulkr asks are done.** Every one had already been closed by a fix run or a rewrite; the rulings are committed on local `main`, unpushed.
  They lingered because `askListIn` (`~/src/skulkr/src/scourTriageWork.mjs`) drops an ask only on a ruling, not when the defect closes.
  Offered to fix that, no answer yet.
- `superpowers/specs/2026-12-19-derived-limits-design.md` still says floating strips and strips of only collapsed panes derive no limits. Both do now.

## Shrinking `useDropIntentTarget.ts` (done 2026-12-30)

Mike, 2026-12-29 late evening: "how the fuck is useDropIntentTarget 1600 lines?"; "definitely split it"; "exact is preferable but i refuse
to believe we need 1500 lines of code to do it". **The number it moved:** 2,047 lines, then 1,048 after the first half (fix runs grew it to
1,134), now 835 over three files: the hook (533), `flowSeams.ts` (seams CSS lays out), `paneGeometry.ts` (boxes a preview displaces).

- **Cut without changing an answer:** the remembered pre-preview sample (both hosts always pass a base layout when they preview), the SVG
  container branch, and a second copy of the sampling in `cedes`.
- **Cut on purpose:** fragments, boxless panes and hidden panes with visible children; see "A flow pane is one box to a drop" in
  `decisions.md`. This reverts fixes for `react.dnd_2` D235, D240, D242 and D246. Dismiss a scour defect that asks for them back.
- **How it was checked:** real `Container`s and `Zone`s in Chromium with every import of the hook routed to a wrapper that calls the old and
  the new one (kept, gitignored, in `.playwright-mcp/drop-compare/` of the main checkout; its paths assume one level up), comparing answers and what a custom `dropIntent` is handed at the same points, at rest and mid-preview.
- A local command that mixes vitest with other test runs is refused. Send each to `onto do` as its own job, and read each exit code: a
  trailing `tail` once hid a Playwright run that had never started.

## State (2026-12-29 evening)

- **Nothing is half done.** The TS4076 build failure is fixed and pushed (30dcd009); CI and Pages have passed on `main` since. `typecheck`
  now checks declarations as the build does. A batch cut before that fix fails to build until it merges `main`.
- **`main` moves by itself.** A skulkr fix drain and triage drain run on this repo and commit to local `main`. Mike okayed pushing the
  build fix, not the ledger commits that keep arriving: read `git log --oneline @{u}..HEAD` and ask before pushing.
- The skulkr dashboard's blank screen was fixed from this session too, in `~/src/skulkr`; its notes are in that repo's `docs/HANDOFF.md`.

## Dependency upgrade, red nightly e2e, and stalled fix runs (2026-12-29)

Mike, 2026-12-28 evening: "upgrade our deps and fix e2e", then "Push branch, test first", then "can we also land all the
outstanding skulkr fixes?" All of it is done once `git merge-base --is-ancestor deps-and-e2e origin/main` succeeds.

- **Engines.** Run 52443381762 passed all three at 5ff264a5, before this branch took in the fix runs. The nightly on `main` is the
  first to test both together: `gh run list --workflow e2e-engines.yml`.
- **A held handle froze in WebKit, fixed in the library.** A press on selected text makes WebKit drag the selection, and pointer events
  stop. `startPointerSession` refuses `dragstart` and `selectstart` while the session is active, including custom seams.
- **Linux WebKit runs here** in the `mcr.microsoft.com/playwright` image (arm64), against Ladle on this Mac. Copy `e2e/` in rather than
  mounting it, since a mount served a cut-off file. A Ladle left running can serve old code: start a new one after an edit.
- `resting-pointer.spec.ts:108` was flaky in WebKit in run 52435353663. Cause unread.
- **jsdom is held at 30**, the one dependency not on its latest; the entry in `TODO.md` says why.
- On a Mac, WebKit fails five tests that GitHub's Linux passes: `grid-sticky:26`, `pages:226`, `strip-oversize:11`,
  `strip-seam-reach:99`, `strip-sticky:33`.
- **Fix runs 407, 470 and 480 landed.** 407 left `react.focus_1` D20, D25, D27, D28 and D31 open. 470 judges a shaded window by the
  desktop's own page rather than its icons' page; no test covers a pager inside the icon layer.
- `skulkr fix land` with several areas starts one process each. For areas that share a branch, one lands them all and the others
  exit 1 with "another skulkr scour is working on"; read the winner's log.

## Strip gaps, hover resampling, and app workarounds (2026-12-24)

Mike, 2026-12-24 evening: "do all three in parallel" (the file splits, the app audit, and hover resampling), then "yes" to
"I'd build the two P2 gaps next ... and should I patch x-helm in the meantime?"

- **File splits and app audit: done, on `main`.** The audit's gaps are entries in `docs/TODO.md`.
- **`placement.fill`, `seam.resized`, and hover resampling: done, on `main`**, all under `## Unreleased` in the changelog. The hover
  cause is recorded done. A resting pointer is now sampled every frame.
- **A nested container is hit where it belongs, not where a preview pushed it: done.** Each container maps a point to where it draws
  each child (`childPoints`), and `hitTargetAt` applies those maps down the tree. A tear still aims at the raw pointer. A CSS transform
  on a pane is not displacement, so such a pane is hit where it is drawn. Flow containers have no layout to compare with and map nothing.
- **x-helm** (its commit 41ec23f) clears the main pane's stored width in a store listener. Drop that, and the same workaround in kouhai,
  lexitron, collego, and astv, once a windease release carries `placement.fill`. Not started, and those repos need his go-ahead.
- **Choices in the design.** Beside a fill pane, an unsized pane splits the rest with it rather than claiming a mean share. In a squeezed row, only a seam touching the
  fill pane still pins the other panes; nothing else can keep the row still.
- Mike, 2026-12-24 evening, "yes to both": push `main` once `origin/main` was merged and tested (done, f30ec09e), and make a
  canceled seam drag put the panes back where they started (done, `src/drag-log.ts`). He then said to
  push the cancel change too once it landed. x-helm has no remote.
- **Choices in the cancel.** It covers everything the built-in handle drags: seams, grid tracks and spans, desktop windows (moves too),
  and workspace roots. A value the app changed mid-drag is kept,
  key by key inside a config or a size. For a pane its owner commits, the drag's values are those it handed over and the owner's first
  change after a handoff, which can be a clamped one. A drag cut short by a changed tree or a vanished seam keeps its sizes
  and now sends `seam.resized`. Arrow keys are not undone by Escape. An app's own seam calls `restoreSeam`.
- Two suite runs each had one browser test time out in `openStory` waiting for the story to load, then pass on retry
  (`tab-stack.spec.ts:83`, 60 of 60 on a rerun, and `custom-seam.spec.ts:291`). It looks like node load, not the code.
- `npx biome check` run inside a worktree crawls. Use `biome format --write <files>` there and lint on the fleet.
- Left from the splits: the scour area name `react.gesture-binding` no longer fits what it holds, and `skulkr area migrate --dry` lists four other
  drifted names.

## Releasing

- **Ask before tagging or publishing** the next one. To release: check `scripts/check-changelog.sh v<version>`, tag the
  tip, push the tag. `release.yml` waits for CI and a three-engine run at that commit; the tag push starts its own
  three-engine run, which takes about an hour. If the job gives up waiting, `gh run rerun <id> --failed` once it is green.
- npm can take several minutes to serve a version after the publish step reports success.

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
- **`skulkr delve order <areas…>` replaces the delve queue** and starts a drain if none runs. To pause, use
  `skulkr delve pause` (added in skulkr `skulkr@b68ec66`), not killing processes; killing drops the running areas
  from the queue.
- windease is registered in `~/.config/skulkr/tenants.json` **read-only**, so the skulkr service
  never starts a round on its own; making it live is Mike's call. The `stories` areas are on the
  **low** tier, kept in skulkr's state directory.

## To confirm with Mike

- Hybrid drives in skulkr (`skulkr@57b0aaf`): `--experiment` keeps a drive to one area; bare `drive` widens a small top
  area too; a hybrid group goes before a big area.
