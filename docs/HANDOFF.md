# Handoff

For the next session in this repo. Branch: `main`, which carries 3.0.0 unreleased (below). Unpushed work:
`git log --oneline @{u}..HEAD`. Open work is in [`TODO.md`](../TODO.md). `skulkr` is not on PATH
here; run it as `node ~/src/skulkr/bin/skulkr.mjs` (below, `$S`), always with
`--config .skulkr/config.mjs`.

## Scour optimizations: working through all seven (2026-12-17)

Mike, 2026-12-17 about 18:50: "we should be getting some new todos re: scour optimization. let's do those"; then, about
19:06: "the goal is systemic fixes, not band-aids. just to be clear"; then, to the report and the pins design: "yes, all
of these changes will go into the next version. keep working through them. pass the baton".

The entries are in [`TODO.md`](../TODO.md) under "Scour optimizations from the defect read of 2026-12-17". They all go
into 3.0.0, breaking changes included. An entry is done when the old way is gone and cannot come back (a type, a single
writer, or a lint rule), not when the cited defects are patched; most of those are fixed already, site by site.

The number this moves: defects filed per entry, by the filter its `TODO.md` entry names, over `.skulkr/defects/*.jsonl`.
It can only be read again after the areas delve the changed code, so it won't move during the build.

- **Done: pointer sessions** (`3281fe17`). `startPointerSession` in `src/gesture-dom.ts`; `scripts/one-pointer-session.grit`
  refuses one assembled by hand. `onto test` passed on that tree. Its entry is now in the "Done, count to re-read" list.
- **Done: derived pins** (`76f2441d`; [design](superpowers/specs/2026-12-17-derived-pins-design.md)). `arrange` in
  `src/store/move/order.ts` is the only writer of `childOrder`; `scripts/one-order-writer.grit` refuses another. The
  full `onto test` passed on that tree.
- **Done: store views** (`1fa964dc`; [design](superpowers/specs/2026-12-17-store-views-design.md)). A computation reads
  `store.truth` or `store.published`; `scripts/one-store-view.grit` refuses a record read off the store. Tell Mike it
  removed the nine `*Truth` methods, which no app calls. The full `onto test` passed on that tree.
- **Done: coordinate spaces** ([design](superpowers/specs/2026-12-17-coordinate-spaces-design.md)). `elementFrame` in
  `src/element-frame.ts` is the one mapper from the DOM; `scripts/one-space-mapper.grit` refuses a raw DOM position.
  Tell Mike what it breaks: `layout.scroll` became `layout.visible`, `stuckRect` and the frozen helpers take it, and
  `Point` and `WarpPoint` are gone. The README's "a point says which space it is in" has the table.
- **Done: replacing a slot** (`ebf41b87`; [design](superpowers/specs/2026-12-18-replace-in-slot-design.md)).
  `captureSlot` in `src/store/replace-slot.ts` is the one way a child takes another's slot;
  `scripts/one-slot-replacement.grit` refuses another. Tell Mike it breaks `FloatHook.replace`, which became the
  strategy hook `renameChild`, and that it fixed floating panes losing the pane they were anchored to or filling.
- **In progress: strategy wrappers** ([design](superpowers/specs/2026-12-18-frame-fields-design.md)). Steps 1 to 3 of
  its build order are built: `src/layout/frame-fields.ts` holds the field tables, mirror and page run through
  `carryResult` / `carryAffordance` / `carryEvent`, and warp assembles by kind. That fixed a live page bug.
  **Start at step 4**, `arranges` and `arrangementOf`; the design lists every call site. Then step 5, whose story and
  browser test (a page with a top bar over a resizable grid) are also unwritten.
- **Last: the layout-input builder.** No design yet. Its entry says to check what drop projection leaves, and steps 5-7
  of that are not built. The assemblers seen so far: `captureRow` in `replace-slot.ts`, `projectFloatItems` and
  `containerStateFor` in `tear.ts`, `focusLayoutInputs` in `focus/strategy-visibility.ts`, and `wrappedSelectionConfig`
  there, which builds items with `nodeToLayoutItem` alone.
- When all are done, run the full `onto test`, then settle kouhai t-1319.

Mike, 2026-12-17 about 23:57: "do them all overnight, passing the baton as necessary". So work through all of them
without asking, and hand off to a fresh session when context runs high.

How to work here, learned this session:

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
- The blits entries belong to another session, in blits.

## Drop projection step 4: merged into 3.0.0, unreleased (2026-12-17)

Mike, 2026-12-17: "resume with step 4". Built on `drop-step4` and fast-forwarded onto `main` at `cf10dadf` (`main` had
not moved since the branch point). A destination host previews a drop by laying out its trial outcome, and the
`getDropPreview` hook and the preview's tree projections are deleted. The
[design](superpowers/specs/2026-12-16-drop-projection-design.md)'s build order records it, with the decisions made
while building, the hand-set preview decision, and the known gaps. The plan is deleted. container-host_1 D103, D112,
D113, and D115 are re-ruled `fixed --in 2a617f3d`, so container-host_1 and core.containers delve again.
core.split-snapshot D109 stays paused until step 5.

Open:

- The post-merge `onto test` on `main` at `cf10dadf` passed: exit 0, Playwright 535 passed, 0 failed, 6 skipped.
- **Steps 5–7** of the design are not planned yet. 3.0.0 stays held until they land.
- Fleet note: `onto do --quiet` sat queued over 10 minutes with every node "unknown (it runs quiet…)"; the step-4
  bench ran with `--solo --max-cores 1` instead. Not investigated.

## Store transactions: merged into 3.0.0, unreleased (2026-12-16)

Mike, 2026-12-15 evening: "can we look through the list of windease defects and see if patterns emerge that suggest we
should change how we architect things in some way?", then "ok, let's start implementing those fixes", "ok, write up the
design for transactions first", to the finished design, "go". On 2026-12-16: "fold into 3.0. drop the deprecated stuff.
you decide on 3. pick whatever is cleanest".

[Design](superpowers/specs/2026-12-15-transactions-design.md), [plan](superpowers/plans/2026-12-15-transactions.md).
**Fast-forwarded onto `main` at `17faca76` (2026-12-16):** store transactions, 2.6.0 folded into 3.0.0, every deprecated
name dropped (`item.meta` is `node.meta`), and `focusNode` refusing a hidden pane or one under a hidden ancestor. `LayoutStrategy` requiring
`initialState` for a state that excludes `undefined` (D71) followed the same day, on Mike's "do it". Seen
passing on the fleet before the merge: typecheck, vitest, and Playwright in Chromium. The post-merge `onto test` passed
(job `23bfce5e`), and the branch and worktree are deleted.

Open:

- **Ask before tagging or publishing.** Mike settled what 3.0.0 holds, not when it ships.

How it was checked, beyond the suite:

- `src/store.rollback.test.ts` fails a random write in random operations and compares the whole store. Breaking the
  journal on purpose makes it fail.
- The same 60,000 random operations through the store from before this work (`8c3f18fc`) and this one gave the same
  state, layouts and events, but for two intended changes: `transaction.begin` always leads, and docking or floating
  into a destroyed parent names that as the error. The script was a throwaway.
- Benchmarks, before any guard was deleted: `tick` 12–15% faster, `setMeta` 4–9% slower, the others level. After the
  deletions only a bundled timing in plain node was taken: `tick` nearly twice as fast, the other two level.
- labkit against a packed build: three failures, the same three it has against `main`'s 2.6.0 (it is on 2.5.0), so
  they belong to labkit's move to 2.6: `Lab.surface.test.tsx` "direct child", and two in `Split.test.tsx`.

Decided while building, not in the plan:

- A loop stopped by `event-loop` still delivers the owed `transaction.end`, or a history listener would never record again.
- A turn's frame is written without a transaction, since it cannot fail; a finished turn gets one.
- A drop refused at commit emits no begin/end pair (it used to emit an empty one).
- `flushNow` from a policy is refused too, since it runs subscribers.
- A placement owner that a listener locks, moves or replaces mid-drag is still skipped, as a test on `main` already required.
- `container-host/placement.ts` keeps its rechecks: owners run inside the transaction and may write.
- Two leftovers that look removable: `includePotential` in `focus.ts` opens a `raise` pair when nothing raises (kept, to
  keep today's events), and the second `moveSlot` in `tear.ts`'s `replaceSlot`.

**After transactions,** two more patterns from the same defect read, filed in `TODO.md`. The first is approved and part-built ([drop projection](superpowers/specs/2026-12-16-drop-projection-design.md), 2026-12-16): steps 1 (store trials, `src/store/trial.ts`, within budget) and 2 (`planDrop` / `applyDrop` in `src/dnd/DragEngine/commit/`) landed 2026-12-17; steps 3 and 4 merged 2026-12-17 (above). **3.0.0 is held until it lands** (Mike: "hold the release so everything goes out at once"). Ten queued fixes in the code it deletes were ruled `fixed` against the design, which pauses three areas' delves until the build re-rules them with its commit: previews, accept checks, focus
succession and the commit each project a drop separately (about 18% of library defects by keyword; dry runs on the
journal would answer it, if a `moveNode` benchmark allows), and nothing gives one answer to whether a pane is showing
(about 9%).

The number this moves: reentrancy defects filed against `src/store` (159 of 312 undismissed on 2026-12-15), from the
registry in `.skulkr/defects/` and the categories in `~/.local/state/skulkr/windease/categories.json`. Read it again once
the areas (all back on) have delved the merged code.

**For Mike to stop:** windease's broken guided-drive refill watcher, pid 941 (`drive-refill.mjs`). A hook refuses killing
it from a session. It fails on every check, so it opens nothing.

## 2.6.0 is cut but not published (2026-12-14)

**Superseded 2026-12-16:** Mike folded it into 3.0.0 (above). Don't release it.

Mike, 2026-12-14 ~12:45: "let's push and release. minor bump at most"; then, after the first release run hit a
build error: "i'm gonna do some more passes anyway" and "so fix but don't release if it hasn't yet".

`main` carries the 2.6.0 cut (`package.json`, `VERSION` in `src/index.ts`, `## 2.6.0` in CHANGELOG, README
"2.6.0 — …" breaking-change sections). The `v2.6.0` tag was deleted after its release run was canceled; npm's latest
is still 2.5.0. New entries go under a fresh `## Unreleased`, folded into the release when Mike says to ship.
To release: check `scripts/check-changelog.sh v<version>`, tag the tip, push the tag; `release.yml` waits for green
CI on that commit. The sixth ruling round's breaking API calls (below) may make it a major instead: ask.

## Grid files moved into `src/layout/grid/` (2026-12-14)

Mike: "yes, move them into grid", then "redo the move once the delves are idle", then "just fix the mess".
Done: grid's helper modules and 14 test files live in `src/layout/grid/`. The move recut scour areas:
`layout.grid` split into `layout.grid_1` and `layout.grid_2` (`scour split`), 14 defects carried from
`layout.floating-gridcells`, and the stale `layout_3` stub (both defects duplicated or fixed) was archived under
`~/.local/state/skulkr/windease/scour-archive/`. The CLAUDE.md trap says how to do such a move next time.
Fix runs 17 and 22 (`nuts.trees`, `nuts.overlap-pack`) had landed by hand; their run records were marked
landed by hand (originals saved as `landingBefore`).

## Splitting the large source files: done (2026-12-14)

All 14 files Mike listed are folders now (`git log main --oneline --grep '^split '`); each commit body says what went
where. The largest non-test source file is now `src/layout/warp.ts` (776 lines), then `react/stories/board-art.ts`
(725), `layout-types.ts` (687), `store/store.ts` (602: the `Store` class, whose doc comments must stay on its
members) and `react/Container.tsx` (599). Splitting further was not asked.

## Hybrid drives by default, in skulkr (2026-12-14)

Mike: "codex is running drives with just one area at a time; they should be hybrid by default". Landed as
`skulkr@57b0aaf` on skulkr `main` (unpushed): bare `scour drive` opens the next hybrid group, and
`scour drive <small area>` pools its family's small unheld siblings (`--solo` opts out). Choices to confirm with
Mike: `--experiment` keeps a drive to one area; bare `drive` widens a small top area too; a hybrid group goes before
a big area. The Codex session's uncommitted `drive commit` work in skulkr was carried across the merge with its
usage-line conflicts resolved to keep both.

## Spread fleet runs (2026-12-14)

The nodes run onto build `1213.2350` (`onto@0e0a64f`, one Playwright slice per node). `onto test --spread 0` on
`99c2b28` took 6.3 min wall (measured once, with studio and keiei also working other jobs): vitest in 15 slices
and Playwright in 8, each across 4 nodes, all green but one Firefox flake (filed in `TODO.md`). Unsharded, the
suite took 8.8–8.9 min on studio and 4.4 min on teitou alone, so spreading beats studio but not teitou.

## Ruling scour defects (2026-12-13)

Mike's ask, twice: "let's process all of the new skulkr questions that came in".

The number this moves: what awaits a ruling, `node $S scour rule --config .skulkr/config.mjs`.
Delves keep filing while they run, so it is never empty for long; each round rules what is listed
when it starts.

Method: a background general-purpose agent per one to three areas gets "Read
`scripts/scour-guided/ruling-brief.md` and follow it exactly. Your areas: …" and returns a table.
Record each `fix`/`dismiss`/`fixed` line with `node $S scour rule <area> <ids…> <ruling> --why "…"`
(ids as separate arguments; each call commits `.skulkr/scour/rulings.jsonl` on `main`). Bring
`question` lines to Mike with AskUserQuestion, recommendation first, and record his call as `fix`
with a why that starts "Maintainer ruled (<date>):". When a defect repeats an earlier ruling's
fix, say "batch with <area> Dn" in its why.

Twenty-six rounds are done, and every form card is answered and recorded (2026-12-17), so the "Open windease cards" below
are history. The twenty-sixth (2026-12-17) emptied the list: 43 ruled (34 fix, 8 dismiss, 1 filed in `TODO.md`). Mike ruled
throttle D61 (focus and an ancestor's visibility publish together at the later deadline), react.dnd_1 D111 and D114
(dismissed), and dnd_2 D118 (refuse the drop). The twenty-fifth (2026-12-16) ruled 34 of 43 (27 fix, 7 dismiss), held store_2 D175 behind card 70 (same defect as store_3 D117), and put 8 on the form as cards 72–77 (73 covers react.presets-hooks D119, D126, D131). The twenty-fourth (2026-12-16) ruled 14 of 15 (11 fix, 3 dismiss) and put react.dnd_2 D110 on the form as card 71 (whether a custom drop resolver's `axis` is the screen axis or the logical one). The twenty-third (2026-12-16) ruled 12 of 15 (9 fix, 2 dismiss, 1 already fixed) and put 3 on the form as cards 68 (layout.warp D112), 69 (store_3 D116), and 70 (store_3 D117). The twenty-second (2026-12-16) ruled 25 of 32 (18 fix, 5 dismiss, 2 already fixed), held container-host_2 D83, D92, D95 behind card 59, and put 4 on the form as cards 64–67. The twenty-first (2026-12-15) ruled all 4 new react.container defects (3 fix, 1 dismiss); everything else waiting is held behind cards 41–63. The twentieth (2026-12-15) ruled 25 of 41 (24 fix, 1 dismiss), held 6 behind open cards (added to their refs), and put 10 on the form as cards 57–63 (card 59 asks whether a desktop raise writes `placement.rank` like a flow raise; layout.desktop D81 and D90 are held behind it). The nineteenth (2026-12-15) ruled 24 of 34 (20 fix, 4 dismiss) and put 10 on the form as cards 47–56 (stories.exotic D48; layout.strip-zoom D79, D80, D85, D89; nuts.preset-strip D35; layout.pack-page D74, D78; layout.floating-gridcells D62, D70). The eighteenth (2026-12-15) ruled 27 of 31 and held 3 behind open cards. The sixteenth and seventeenth (2026-12-15) ruled 70 of 73 with triage agents briefed by a scratchpad copy of `scripts/scour-guided/ruling-brief.md`'s method; the live ledgers are `~/.local/state/skulkr/windease/scour/<area>/ledger.json`, not the repo's `.skulkr/scour/` copies. Asks go on the rulings form (https://claude.ai/artifact/LPoD5q9KPHGmNDNksDoVAd) instead of AskUserQuestion. Mike answered cards 38–53 and 61–63 on 2026-12-16; all are recorded as `fix` (snapshot D37 and core.events-history D137 re-ruled from dismiss/filed). Open windease cards: 54 (layout.pack-page D78; D81, D90 held), 55 (layout.floating-gridcells D62; layout.grid_2 D81 held), 56 (layout.floating-gridcells D70), 57 (layout.column-desktop D74), 58 (layout.column-desktop D76), 59 (stories.custom-desktop D61; layout.desktop D81, D90 held: whether a desktop raise writes `placement.rank`), 60 (react.presets_1 D100, D109), 64 (core.events-history D144), 65 (focus D158), 66 (container-host_2 D103), 67 (container-host_2 D105), 68, 69, 70 (store_2 D175 held), 71, 72 (dnd_2 D110), 73, 74 (react.workspace-focus D113), 75 (core.events-history D156), 76 (core.events-history D164), 77 (core.split-snapshot D111). A held defect has no ruling: rule it with its card's answer. Ingest answers with `db_list` collection `answers`. The fifteenth (2026-12-14) ruled 12. Mike ruled: `NodeHints.order` and `LayoutNode.hints.order` are deprecated in favor of `Node.order` and removed in 3.0 (core.node-machines D22); `GeometrySource` gains an optional `isPlaced` so navigation stops descending into unplaced containers (focus D38). layout.strip D83 adds an optional argument to the exported `commitBury`, ruled `fix` without asking. The fourteenth (2026-12-14) ruled 21 and emptied the list. Mike ruled: a raw `machine.send` on a store node stays supported and the store reconciles focus and hide around it (store_1 D54, D60); overlap strip seams report bounds as seam position, not pane width (layout.strip D69). The thirteenth (2026-12-14) ruled 16 and emptied the list. Mike ruled: a floating tab's dock into a controlled tear-enabled stack is refused at hover (dnd_1 D58); flowed pagination builds a page from the front, replacing D32's longest-fitting-prefix rule (layout.pack-page D42); the drag payload gains an optional raw pointer for sticky zones (layout.floating-gridcells D42); `moveNodes` applies `arrivalPlacement` to every node (store_3 D34). The twelfth (2026-12-14) ruled 17 and emptied the list. Mike ruled two additive public types: an optional `collapsed` report on `GeometrySource` so navigation stops skipping full-size grid panes (focus D22), and an optional `LayoutStrategy` query for the children a strategy shows, which page implements and stack's special case moves onto, so succession stops focusing a pane on an inactive page (focus D32). The eleventh (2026-12-14) ruled 5 in layout.strip-zoom, Mike ruling that a y-axis seam
drag under tilt uses the true perspective inverse (D57). Ten rounds before it: The tenth (2026-12-14) ruled 5; Mike ruled react.dnd D62 docs-only (a `touchScroll`
handle can't scroll inside a `reorder` pane without it), then 4 more in layout.strip-zoom: under tilt a grid emits
one column seam per row band (D50). The ninth (2026-12-14) ruled 14 and emptied the list; Mike ruled that a reordering flow Zone
writes CSS `order` on child wrappers, `reorderInParent` applies `arrivalPlacement`, a window on the zoom rect counts
as zoomed (doc), and zoom restore clears x/y so a cascaded window rejoins the cascade (additive `ZoomRecord` field).
The eighth (2026-12-14) ruled 21; Mike ruled `cols: 0` an invalid value (additive
`ConfigFieldSpec` form), projected icons undraggable in an inner desktop, and strip admission by preferred size.
The seventh (2026-12-14) ruled 15 defects and dismissed two `react.presets` repeats
(D24 of D2, D51 of D3) left by the carry. Mike ruled dnd_2 D38: a controlled drop's `ChildOrderChange` gains an
optional flag telling the host to clear the dragged child's cell (additive). Next round: whatever delves have filed since. A `$C`-style unquoted flag variable doesn't split in zsh, so
pass `--config .skulkr/config.mjs` literally.

## Decided in conversation, not in the code

- **Mike's rulings break the public API**, so the next release is probably a major: `createNode`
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
  prune/collapse, and a split onto a zoomed pane keeps the zoom. These land after the unpublished 2.6.0 cut,
  so the release that carries them is probably a major.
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

## Approved: split warp.ts and five more large files (2026-12-15)

Mike approved (2026-12-15): land each file's queued fixes first, then split it. Files and the scour area
that covers each: `src/layout/warp.ts` 1,596 lines (`layout.warp`, was `layout.strip-zoom`), `split.ts` 1,052
(`core.split-snapshot`), `tear.ts` 1,026 (`core.tear-testkit`), `react/useContainerLayout.ts` 888
(`react.workspace-focus`), `react/Container.tsx` 831 (`react.container`), `layout/page.ts` 804
(`layout.pack-page`). Every one had fixes running or queued; `scour bump ... --fix` put warp,
tear-testkit, and split-snapshot at the head of the fix queue. Split a file once its area shows nothing
open or in flight in `scour fix ls`. layout.warp's first 17 fixes landed (fix 255); the twenty-third round queued 3
more (D99, D103, D105), bumped to the head of the queue; split warp when they land. warp's plan: `src/layout/warp/` with `options.ts` (finiteOr/clamp01),
`map-result.ts` (mapResult, seam/channel mapping, splitGridSeams, mappedSticky), `tilt.ts`, `swell.ts`,
`bow.ts`, `invert.ts` (invertPoint, invertEvent, pointersFor), `compose.ts` (overflow, deformedOverflow,
warp). Each move follows the CLAUDE.md scour-area trap: `scour halt` running delves first, then
`scour rename --apply`, `split`, `carry`.

## Flow rank rulings (2026-12-15)

Mike ruled the three flow-rank questions: a pin in a flow parent holds its slot and doesn't block a raise;
`placement.rank` is never renumbered; presets number flow z-index over visible panes only (done, `f49d049c`).
Recorded in `docs/concepts.md`.

## Queued (2026-12-15)

- **Mike's queue**, word for word (2026-12-15 ~09:40): "5 -> 3 -> 4", over this list: 5 = the two skulkr follow-ups
  (done), 3 = the TODO entries filed that morning (done: D98/D104 wrap fix `4e2bbca8`, D84 flow rank `ba676553`), 4 =
  older `TODO.md` work: equal-depth drop targets ignore paint order; grid reach repacking cost; retire the stale
  duel-board entry. Item 4: paint order done (`35776cdd`); the duel-board entry was already retired (`99c2b28b`); grid reach repacking is still open, a design problem (see `TODO.md` "grid"), waiting on Mike's say on whether to spend a design pass on it.
- New `TODO.md` entries from 2026-12-15: a preset can't drop a hint it declared (`core.node-machines` D61); depth-first
  event delivery (`store_1` D157, D160).

## Candidates for next

- Fix runs: every `fix` ruling queued its area (`node $S scour queue ls --config .skulkr/config.mjs`).
  Nothing has fixed them yet.
- From an earlier survey: the grid reach repacking cost.
