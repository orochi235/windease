# Handoff

For the next session in this repo. Branch: `main`. Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`. An unquoted flag variable doesn't split in zsh, so pass that flag literally.

## Strip gaps, hover resampling, and app workarounds (2026-12-24)

Mike, 2026-12-24 evening: "do all three in parallel" (the file splits, the app audit, and hover resampling), then "yes" to
"I'd build the two P2 gaps next ... and should I patch x-helm in the meantime?"

- **File splits and app audit: done, on `main`.** The audit's gaps are entries in `docs/TODO.md`.
- **`placement.fill`, `seam.resized`, and hover resampling: done, on `main`**, all under `## Unreleased` in the changelog. The hover
  cause is recorded done. A resting pointer is now sampled every frame, so any case under the TODO entry about hit bounds an
  ancestor's preview has moved would flicker, not just pick wrong. That makes it the next one to take.
- **x-helm** (its commit 41ec23f) clears the main pane's stored width in a store listener. Drop that, and the same workaround in kouhai,
  lexitron, collego, and astv, once a windease release carries `placement.fill`. Not started, and those repos need his go-ahead.
- **Choices in the design.** A canceled drag sends no `seam.resized`, though its panes keep the sizes the last move gave them. Beside a
  fill pane, an unsized pane splits the rest with it rather than claiming a mean share. In a squeezed row, only a seam touching the
  fill pane still pins the other panes; nothing else can keep the row still.
- **`origin/main` has diverged; merge it before anything else.** A cloud session pushed five commits on 2026-12-24 (4bc9d22a to
  ac7c1d6a). 06ac3454 edits `src/split.ts`, which is now a barrel, so its change to the flattened strict split has to be carried into
  `src/split/` by hand. It and d1b698a6 also close TODO entries. Fleet-test the merge.
- **Not pushed.** He was asked and has not answered. x-helm has no remote.
- `npx biome check` run inside a worktree crawls. Use `biome format --write <files>` there and lint on the fleet.
- Left from the splits: the scour area name `react.gesture-binding` no longer fits what it holds, and `scour rename` lists four other
  drifted names.

## 3.0.0 is tagged and published (2026-12-23)

`v3.0.0` is 2f7faac0; 2.6.0 was folded into it and never published. New changelog entries go under a fresh
`## Unreleased` above `## 3.0.0`.

- **Ask before tagging or publishing** the next one. To release: check `scripts/check-changelog.sh v<version>`, tag the
  tip, push the tag. `release.yml` waits for CI and a three-engine run at that commit; the tag push starts its own
  three-engine run, which takes about an hour. If the job gives up waiting, `gh run rerun <id> --failed` once it is green.
- npm can take several minutes to serve a version after the publish step reports success.
- labkit against a packed build had three failures on 2026-12-16: `Lab.surface.test.tsx` "direct child", and two in
  `Split.test.tsx`. It had the same three against 2.6.0, so they belong to labkit's move off 2.5.0.

## The TODO batch (2026-12-18): built

Mike, 2026-12-18 afternoon: "push. anything we can pick up in todo?", then, to my list, "yes" and "do as many of these as
you can?" So build without waiting for a plan review.

Done and on `main`: the three quick fixes, drop projection 5–7, and the three designs of 2026-12-19 (derived limits, the
zoomed scroll frame, and [one answer to whether a pane is showing](superpowers/specs/2026-12-19-showing-design.md), landed
2026-12-20). Each spec's "As built" section has the departures.

- **Counts to re-read** once scour has delved the new code: `scripts/defect-patterns/drop-projection.py` and `showing.py`.
- **Next, if he asks for more:** the open `[scour]` causes in `docs/TODO.md`. The strategy lookup landed on 2026-12-22
  (`docs/superpowers/specs/2026-12-22-strategy-lookup-design.md`).

Its worktree and branch are gone (2026-12-21): start the next piece in a fresh worktree off `main`, and merge to `main`
in small pieces, each with a green `onto test`.

Landing takes about eight minutes of suite, and `main` often moves in that time. What worked: merge `main` into the
branch, then one background command that runs `onto test --priority 1`, retries on "403 Forbidden … busy", and on green
fast-forwards `main` if it has not moved. Brief git processes take the worktree's `index.lock`: retry, don't delete it.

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

## Ruling scour defects

2026-12-20: every defect then waiting is ruled, seven of them by Mike, who took each recommendation. Their whys start
"Maintainer ruled (2026-12-20)". The `fix` rulings are only in the plan: **no fix run is queued**, and queueing one
(`scour fix add <area>`) waits for him to ask.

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

2026-12-21: Mike took the triage recommendation on layout.column-desktop D98 (dismiss), layout.desktop D109,
and layout.floating-gridcells D75 and D87 (fix). He ruled dnd_1 D296 fix (stack body, as documented). Nothing awaited
a ruling on 2026-12-24.

Asks can also go on the rulings form (https://claude.ai/artifact/LPoD5q9KPHGmNDNksDoVAd); ingest answers with `db_list`
collection `answers`. Every card is answered and recorded (2026-12-17). A held defect has no ruling: rule it with its card's answer.

## Decided in conversation, not in the code

- **Mike's rulings break the public API**, and 3.0.0 carries them: `createNode`
  refuses `placement` without `parentId` (type and runtime) and `placement.pinned` at creation;
  `LayoutStrategy.dispatchAffordance` returns proposed placements instead of writing;
  `ContainerProps` becomes a union for the `children` form. The rulings' whys say what each needs
  (README/CHANGELOG notes). Additive, from the third round: `ZoneProps` gains `allowsPinning`,
  `autoPrune`, and `autoUnsplit`; `PanelProps` gains `kind`; from the seventh, `ChildOrderChange` gains a
  clear-the-cell flag; keyboard moves honor accept policies.
  The rest of his calls change visible behavior without breaking types. Fourth round (2026-12-14), breaking:
  a listener that registers, unregisters, or moves a node while a move or unregister cascade is in flight
  throws; `transact` and `withLocksSuspended` refuse async callbacks (type and runtime); `lock.resize` lets a
  write through that only holds a pane at its rendered size; `LayoutResult.channels` gains declared geometric
  keys that mirror and warp map. Additive: `DropTarget.frame()`, `MoveOptions.placement`, a column-first
  `GridConfig` fill, store methods to change a node's kind and remove its container capability; a drop's
  wrapper inherits the pane's size hints.
  Sixth round (2026-12-14), breaking: `Machine.state` becomes a read-only getter; undo/redo refuse while a
  history transaction is open; a gesture `commit` or undo/redo `restore` that returns a promise throws; Zones
  always box their children, so direct-child CSS (`> .windease-panel`, `> .windease-zone`) stops matching in
  flow-only zones. Additive: `AffordanceRenderArgs.clipHitArea`. Twelfth round, additive: `GeometrySource` gains an optional `collapsed` report, `LayoutStrategy` an optional shown-children query (which changes what `chooseSuccessor` returns), and `DesktopConfig`/`FloatingConfig` gain `inner`. Thirteenth round: the drag payload gains an optional raw pointer (additive); visible: controlled stacks refuse a floating dock, flowed pages fill from the front, and `moveNodes` honors `arrivalPlacement`. Fourteenth round, visible: the store reconciles raw machine sends, and overlap seams' `aria-value*` become seam positions. Fifteenth round, additive: `GeometrySource.isPlaced`, an optional `commitBury` argument; deprecated: `hints.order` (removal in 3.0 is breaking). Visible: drop previews model the drop's
  prune/collapse, and a split onto a zoomed pane keeps the zoom.
  2026-12-18, second batch, breaking: registering a node whose focus or lifecycle machine belongs to another node ID in
  the store throws. Additive: `DropIntentContext.resolve(options)`. Visible: a pane a packer turns measures its content
  at the upright width, and `splitPreview="none"` on the container resolving a split silences nested previews too.
  Third batch, additive: `<Container pointer>` gains an opt-in that follows the pointer over panes drawn past its box.
  Fourth batch, additive: a stack option `fallback: 'recent'` (its history stays out of snapshots). Visible: strip seams
  and desktop window drags follow the pointer's position, so past a bound they wait for it to come back; a split drop's
  tab stack counts its tab bar in its minimum; a strip made by a split drop inherits `allowsPinning: false`.
  2026-12-20, breaking, built 2026-12-21: `'moved'` leaves the `focus.successor` and `SuccessorInput` reasons; a turned
  pane's `minSize` limits its slot, which changes which strict splits throw (three turned-pane tests reversed, not one). Visible: a `<Container>` with JSX children writes its child order back;
  the container resolving a split sets the preview mode; a workspace seam drag saves every scaled-down sidebar in its group;
  shades standing in for icons draw beneath open windows. Three of those four visible ones are on `main` (eee1f456,
  e9787007, 58158c6d); the `<Container>` JSX order (react.container D139) is in batch 2 of scour fix 349, so don't build it by hand.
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
- Grid reach repacking (`docs/TODO.md`, Performance) is a design problem: should a design pass be spent on it?
