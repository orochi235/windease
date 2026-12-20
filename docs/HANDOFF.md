# Handoff

For the next session in this repo. Branch: `main`, which carries 3.0.0 unreleased. Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](../TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`. An unquoted flag variable doesn't split in zsh, so pass that flag literally.

## 3.0.0 waits for Mike's go-ahead (2026-12-18)

- It was held for the drop projection ("hold the release so everything goes out at once", Mike), which is on `main`.
- **Ask before tagging or publishing.** Mike settled what 3.0.0 holds, not when it ships. npm's latest is 2.5.0; 2.6.0
  was folded into 3.0.0 and never published.
- To release: check `scripts/check-changelog.sh v<version>`, tag the tip, push the tag; `release.yml` waits for green CI
  on that commit.
- labkit against a packed build had three failures on 2026-12-16: `Lab.surface.test.tsx` "direct child", and two in
  `Split.test.tsx`. It had the same three against 2.6.0, so they belong to labkit's move off 2.5.0.

## Next: the TODO batch (2026-12-18)

Mike, 2026-12-18 afternoon. First: "push. anything we can pick up in todo?" I listed drop projection 5–7, three quick
fixes, three items that need a design, and the file splits, and offered to plan 5–7. He said "yes", then:
"do as many of these as you can?" So build without waiting for a plan review.

Work happens in the worktree `.worktrees/todo-batch`, branch `todo-batch`, because scour lands on `main` hourly. Merge
to `main` in small pieces, each with a green `onto test`. `git log --oneline main..todo-batch` shows what is unmerged.

Landing takes about eight minutes of suite, and `main` often moves in that time. What worked: merge `main` into the
branch, then one background command that runs `onto test --priority 1`, retries on "403 Forbidden … busy", and on green
fast-forwards `main` if it has not moved. Brief git processes take the worktree's `index.lock`: retry, don't delete it.

1. The three quick fixes (dropped hints, the unshown tab, raise transactions) are done and on `main`.
2. Drop projection 5–7 are done and on `main`, and dnd_1 D240, D245, D248 and core.split-snapshot D109 are ruled fixed.
   The [design](superpowers/specs/2026-12-16-drop-projection-design.md) says what each step became. Two departures from
   the plan: a strict split is checked at the end of its own transaction rather than in a trial, and the first sample of
   a drag asks each empty container up to three times, not once.
   Left over: re-run `scripts/defect-patterns/drop-projection.py` once scour has delved the new code.
3. Three designs, written up on 2026-12-19. Mike read the summary and answered "go", which takes every recommendation:
   derived maximums ship and there is no opt-out; a zoomed-out box keeps its top-left corner and nothing clips; `showingOf`
   stays internal for 3.0.0. Build them in this order and land each on `main` by itself.
   - [Derived size limits](superpowers/specs/2026-12-19-derived-limits-design.md): built. Its "As built" section has the
     departures and what it changed.
   - [The zoomed scroll frame](superpowers/specs/2026-12-19-zoomed-scroll-frame-design.md): built, without a clipping frame. Its
     "As built" section says how.
   - [One answer to whether a pane is showing](superpowers/specs/2026-12-19-showing-design.md): **next**, not started.
4. File splits wait for their scour areas. `layout.warp` has four fixes ruled on 2026-12-18, so it is not ready.

This machine's load average was over 300 that afternoon: keep even `biome` to the changed files.

## Tell Mike: what the scour optimizations break

All seven are done and in 3.0.0; their designs and the counts to re-read are in `TODO.md`. Drop a line once he has heard it.

- Store views removed the nine `*Truth` methods, which no app calls.
- Coordinate spaces: `layout.scroll` became `layout.visible`, `stuckRect` and the frozen helpers take it, and `Point` and
  `WarpPoint` are gone. The README's "a point says which space it is in" has the table.
- Replacing a slot: `FloatHook.replace` became the strategy hook `renameChild`. It also fixed floating panes losing the
  pane they were anchored to or filling.
- Strategy wrappers: splitting a pane of a row inside a pager or a floating layer joins that row rather than making a
  group, and a custom strategy named `'strip'` to be treated as one now needs `arranges`.
- The layout-input builder: `canAccept` and accept policies no longer see children the host's `includeChild` filters out.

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
- Grid reach repacking (`TODO.md`, "grid") is a design problem: should a design pass be spent on it?
