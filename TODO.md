# TODO

Future work, sectioned by item. Append new ideas here rather than scattering
them. Tag major items with `[HIGH]`, and ones worth doing but not next with
`[MED]`. `[scour]` marks a scour optimization: a structural change that the
skulkr defect data says would end a recurring cluster of defects, with the count
to re-read once the areas have delved the changed code. What has already shipped is in
[`CHANGELOG.md`](CHANGELOG.md).

## Test-harness gaps

- **A geometry read outside a poll can catch a layout that is still arriving.**
  Panes render in flow until their container has measured itself, and animate
  between placements after that, so a box read the instant a story opens or a
  gesture ends is a frame on the way to the layout. It reads as "the gesture
  did nothing". `openStory` cannot wait it out: every preset stamps
  `data-node`, and the zone above them satisfies it on the first paint.

  The rule, stated on `boxOf` in `e2e/fixtures.ts`: a read that feeds a gesture
  or stands as a baseline uses `settledBox`, and an assertion about where
  something ended up goes through `expect.poll`.

  A gesture that must leave something where it was asserts through
  `expectStill`, which waits for two rendered frames and then holds the
  answer for 300ms (2026-11-04).

  `e2e/raw-geometry.grit`, a Biome plugin, fails the lint on a `boundingBox()`
  outside `fixtures.ts`, on an awaited `boxOf` in a test body outside
  `expect.poll`, and on `expect(await settledBox(…))` in a test body.

  Still short of it: a settled read stored in a variable and asserted on
  later, or `expect.poll(…).toEqual(before)` standing in for "nothing moved",
  which passes at once. The lint cannot tell either from a legitimate use, so
  review catches them. Every existing site was audited on 2026-12-14: a poll
  back to a baseline is sound once the test has proved the thing moved, and a
  settled read after a gesture is sound once a poll has proved the gesture
  rendered.

- **The suite fails under machine load, and the failing specs move between
  runs.** Reproduces readily once the load average passes roughly twice the
  core count — three consecutive full runs at 25–32 on a 12-core machine
  produced three non-overlapping failure sets. That wandering is the signature:
  a red run whose failures move when you re-run it is the machine, not your
  change. `--workers=2` does not rescue it, and re-running one spec alone
  always passes, so isolation proves nothing either way.

  The converse holds too: one test failing run after run, on an idle fleet, is
  not load. Repeat it alone with `--repeat-each 60 --workers 8` and read the
  failing trace. The Chrome 150-tab close test failed 6–10 times in 60 that way
  because WebKit's overlay scrollbar, shown after the tab strip scrolled,
  covered the close button. The trace's tell was
  `<div role="tablist"> intercepts pointer events` on every retry of the click.
  A scrolling strip of buttons hides its scrollbar now (2026-10-30, f9eab79).

  `scripts/flake-census.mjs` measures this rather than reasoning about it:
  it repeat-runs the suite in an `idle` and a `loaded` arm and ranks every
  test by failure rate and mode. The first census, at af9b064 (2026-11-07),
  found nothing to rank: 16 idle runs on teitou (18 cores, 3.7 minutes each)
  and 5 loaded runs on studio (10 cores, 20 spinners, load average near 59,
  13.4 minutes each) passed every test every time. The load that once
  produced wandering failures no longer does, at least on studio. The
  sixth loaded run lost Ladle's dev server (`ECONNRESET`) and failed 300
  tests at once. The same load also killed studio's onto agent, which runs
  as a system daemon and needed a manual restart. The loaded arm now
  defaults to one spinner per core.

  Three distinct modes, and only the first is bounded by anything:

  - **Story-load margin.** `openStory` waits for the first placed node; against
    a cold Vite cache under load that cost 6216ms on Firefox against 2381ms on
    WebKit, past the default 5s. Now a condition-based wait with a 30s budget
    (`e2e/fixtures.ts`), sized against the 15.4s the slowest cold-cache test
    takes. `scripts/probe-story-load.mjs` measures it per engine.
  - **Whole-test timeout**, seen on both Firefox and WebKit: a single call
    never resolves — `keyboard.press`, a drop — and the test hits Playwright's
    own 30s. Nothing bounds this; it is starvation, and raising the budget only
    trades a red run for a slow one.
  - **A navigation that fails outright**: Firefox's `page.goto` threw
    `NS_ERROR_FAILURE` opening `grid--dock` in `openStory` once, in a full run
    at ad3e041 on the fleet (2026-11-19), and passed on retry. Seen once, so
    nothing yet says whether it is load or Ladle's dev server.
  - **A geometry assertion read mid-layout**, the entry above — a real
    `toBeGreaterThan` failure rather than a timeout, so it is the one mode that
    can be mistaken for a genuine regression.

## Two defect patterns that store transactions left open [HIGH]

A read of the scour defects on 2026-12-15 found three patterns. Store transactions
fixed the first (merged into 3.0.0). These two remain:

- **Drops are projected in several places.** Previews, accept checks, focus
  succession, and the commit each work out separately what a drop will do, so they
  disagree. This accounts for about 18% of library defects, by keyword.
  [Drop projection](docs/superpowers/specs/2026-12-16-drop-projection-design.md)
  runs the commit as a trial on the transaction journal and reads every answer from it.
  All seven steps are built (2026-12-18). Re-run `scripts/defect-patterns/drop-projection.py` once the areas
  have delved the new code.
- **Nothing gives one answer to whether a pane is showing.** About 9% of defects.
  [Design](docs/superpowers/specs/2026-12-19-showing-design.md) approved 2026-12-19.

The measure to re-read once the areas have delved the merged code: reentrancy
defects filed against `src/store` (159 of 312 undismissed on 2026-12-15), from
`.skulkr/defects/` and `~/.local/state/skulkr/windease/categories.json`.

## Scour optimizations from the defect read of 2026-12-17 [scour]

A second read of the scour defects (4,396 undismissed, by keyword over each
defect's cause and claim, precision sampled by hand, each cause confirmed in
the code). Nearly every defect counted is fixed, one site at a time; the
structure that keeps producing them is not. Counts leave out
`src/react/stories` only where noted, and 95 of the 98 open defects have no
category, so filter on cause and claim, not category.

Open, from `skulkr causes` reading all 5,031 defects on 2026-12-19, each confirmed in the code that day. Counts are of
defects found before the fixes below, so re-read them first. `skulkr causes <id> --tenant windease` lists a cause's defects,
and `--done <id> --in <sha>` records its fix, which closes the entry:

- [ ] `[scour]` **Strip resize limits have formulas of their own** (136, `resize-arithmetic-apart-from-layout`). Seam limits,
  steps, and travel are worked out per resize mode in `src/layout/strip/bounds.ts` and `strip/drag/`, and must agree with
  the layout. Proposed: find them by laying out candidate sizes, as a grid's `spanReacher` mostly does.
- [ ] `[scour]` **Each part works out for itself which panes are showing** (101, `shown-children-reinferred-by-consumers`):
  `hasReachableRect`, `shownChildren`, `isShownInAncestors`, and `isShownSuccessor` in `src/focus/`, among others.
  Proposed: one answer from the current layout, counting ancestors, collapse, paging, and what the host leaves out.
- [ ] `[scour]` **Each caller looks up a container's strategy in its own order** (33, `strategy-resolved-from-many-registries`):
  `policyWorld` (`src/move.ts`), `splitDockingFrom` (`src/dnd/DragEngine/tree.ts`), `floatContext` (`src/tear.ts`), and
  `focusLayoutInputs` (`src/focus/strategy-visibility.ts`). Proposed: one lookup by container. It would also settle the
  host-free wrap entry (core.tear-testkit D76).
- [ ] `[scour]` **A drag keeps its last hover until something asks it to look again** (32, `hover-needs-explicit-invalidation`):
  `resample` and `refreshHoverGeometry` in `src/dnd/DragEngine/engine.ts`. Proposed: sample every frame of a drag, if the
  cost allows, since the DOM reports no event for some of what can change the answer.

Done, count to re-read once the areas have delved it:

- **Strategy wrappers** (2026-12-18): `src/layout/frame-fields.ts` gives every
  geometric field a kind, and `arrangementOf` recognizes a strategy by what it
  says it `arranges` ([design](docs/superpowers/specs/2026-12-18-frame-fields-design.md)).
  Was about 80. Filter: `mirror.ts`, `warp.ts`, `page.ts`, wrapped strategy,
  `strategyId`, sticky, `buryTravel`, `GRID_SEAM_BANDS`.
- **One layout-input builder** (2026-12-18): `layoutRow`, `layoutItem`, and
  `layoutInput` in `src/layout-node-adapter.ts` take a `LayoutContext` with no
  optional part ([design](docs/superpowers/specs/2026-12-18-layout-input-design.md)).
  Was about 60. Filter: `nodeToLayoutItem`, natural, measured, collapse,
  viewport, or pointer missing, in focus, tear, split, tree, and keyboard move.
- **One pointer session** (2026-12-17): `startPointerSession`. Was about 60 to
  90 defects. Filter: pagehide, blur, pointer capture, pointerup, Escape,
  teardown, in `AffordanceHandle`, `RevealHandle`, `pointerDrag`, and
  `DragController`.
- **Derived pins** (2026-12-17): a pin is a flag, its slot is its place in
  `childOrder`, and `arrange` in `src/store/move/order.ts` is the order's only
  writer ([design](docs/superpowers/specs/2026-12-17-derived-pins-design.md)).
  Was about 130. Filter: pin, pinned, slot, `childOrder`, clamp.
- **Store views** (2026-12-17): a computation reads one `StoreView`,
  `store.truth` or `store.published`, and lint refuses a record read off the
  store ([design](docs/superpowers/specs/2026-12-17-store-views-design.md)).
  Was about 120. Filter: truth, published, withheld, throttle, lags. Dependent
  records publishing as one group was left alone; file it again if defects of
  that kind keep coming.
- **Coordinate spaces** (2026-12-18): screen, page, scroller, and layout
  positions have their own types, `elementFrame` is the one mapper from the
  DOM, and lint refuses a raw DOM position in library code
  ([design](docs/superpowers/specs/2026-12-17-coordinate-spaces-design.md)).
  Was about 215. Filter: coordinate, scroll offset/position, sticky,
  untransformed, ancestor transform/scale/scroll, footprint, drawn box, shadow
  root. Shadow-root defects about focus, press recognition, or popover order
  are in that count and were not addressed.

- **Replacing a slot** (2026-12-18): `captureSlot` in
  `src/store/replace-slot.ts` carries everything a parent keeps about a child,
  and a strategy's `renameChild` renames the ids it keeps
  ([design](docs/superpowers/specs/2026-12-18-replace-in-slot-design.md)).
  Was 45. Filter: zoom, `activeId`, wrapper, unsplit, replaced, slot, in
  `store/wrap.ts` and `split.ts`.

Also seen: 107 observer and listener causes filed outside `reentrancy`, so the
transactions measure above undercounts by category.

## Workspace

Zones nested under one root container tile, with draggable gutters between
them: the Ladle Playground builds a single root `strip` and derives `main`,
`sidebar` and `dock` from it through `store.split`. Zones a consumer composes
as *separate roots* in its own CSS share one coordinate space
([design](docs/superpowers/specs/2026-08-22-root-origin-geometry-design.md)),
and `<Workspace>` gives them seams, a root that hides when its seam is pushed
past the floor, and one root zoomed over the rest — documented in the README's
**Workspace: seams between separate roots**, with `arrangeWorkspace`
(`src/workspace.ts`) underneath.

No consumer has used it yet: `brainhouse/client` and `@weasel-js/labkit` both
build their shells as nested strips.

Open question:

- **Zone roles, if apps keep writing the same lookup.** Today an app keeps its
  own ids for "main" and "dock"; `store.getRoot` and `moveNode` cover "which
  zone has focus" and "promote to main" (README, Workspace). The next step, if
  wanted, is `hints.role` on a root (free-form, never interpreted, carried by
  snapshots since they copy `hints` whole) and `store.rootWithRole(role)`, so
  generic UI such as a "Send to main" command can be written against roles. It
  adds without breaking anything, so long as nothing else claims `hints.role`.
  Name it there rather than on `meta` (app data) or `kind` (chrome dispatch).
  A dock that follows the focused root is a separate step: `<Workspace>` would
  start placing roots, which today only the app's CSS does, so it needs a
  design first.

## Drag and drop

Shipped, and documented in the README's Drag and drop and Resize sections:
`<DragHandle>`, drop-target highlighting with an insertion-point preview,
reorder within a zone, a cursor-following ghost (`defaultDragOverlay`, replaced
via `renderOverlay`), and the settle animation (`settleMs` on `<Container>`,
suppressed under `prefers-reduced-motion`). A prospective split previews as a
live layout (`splitPreview: 'layout'`, now the default). Per-child resize
shipped in 0.5.0 via `placement.size`; `resizeMode: 'neighbor'` makes a seam
behave like a splitter rather than pushing panes down the stack.

Still open:

- **`insertionIndexByMidpoint` and `axisFromRects` stay unreplaceable,
  deliberately.** `dropIntent` subsumes both, because replacing the resolver
  replaces the calls to them.

- **Pane drags and seam drags share one gesture lifecycle (2026-10-27).**
  `Gesture` (`src/gesture.ts`) is headless. A drag runs through it in four
  steps: `begin` under a lock check, `offer` a target under another lock check,
  `release` to commit, or `cancel`. The commit runs inside one labeled
  transaction unless the store call it makes is already one undo step. While
  armed, `state().message` is the line a live region reads. Each pipeline keeps
  its own reducer for deciding what to offer: `DragEngine`'s hit-test and accept
  checks, `trackBury`, `trackReveal`. `DragEngine` runs every pane drag through
  a `Gesture`. `AffordanceHandle` and `RevealHandle` bind one with `useGesture`
  (`src/react/useGesture.ts`). The press under all three is one
  `startPointerSession` (`src/gesture-dom.ts`, 2026-12-17), which owns every way
  a press can end; `scripts/one-pointer-session.grit` fails the lint on one
  assembled by hand. It is public, with `useGesture`, so a function-form
  `affordances` renderer runs the same lifecycle (README, "Drawing your own seam").

- **Open question, nothing decided: should input binding come from
  `@weasel-js/gestures`?** That package (1.0.4, zero dependencies, no React or
  DOM) is a route grammar — `drag.handle`, `alt+drag.seam` — parsed and matched
  against a normalized input event, plus a `describeRoute` that renders a
  binding in plain English. It answers "which input happened and what is bound
  to it," which windease has no vocabulary for at all: today a seam drag starts
  because `pointerdown` is wired to a handle, and a consumer cannot rebind it.

  It does *not* answer the harder half — an in-flight gesture accumulating
  toward a commit, its intent resolved from geometry (overshoot past a clamp,
  edge band, midpoint) and gated by locks. Every drag semantic this library has
  or wants is one `drag` atom to that grammar.

  So the trigger that would justify the dependency is a consumer asking to
  *rebind* a gesture, not the semantics catalog growing. Nobody has asked.
  Weigh against it: `@weasel-js/labkit` already depends on `windease ^2.0.0`,
  so taking the dependency puts both directions across one repo boundary and
  makes a coordinated change a two-release sequence. Worth stealing regardless
  of the outcome: the `GESTURE_DESCRIPTORS` shape, one table every consumer
  reflects off, so adding an entry updates the matcher and the UI together.

## Focus bookkeeping

Nothing open. `strategy.navigate`'s answer is validated now — an id naming a
node with no `focus` capability, and a `navigate` that throws, are traced on
`workspace` and answered by the geometric search, the same contract a
replacement `resolveNavigation` policy already had (`src/focus/resolve.ts`).

## Playwright e2e suite

Shipped. `npm run test:e2e` drives the Ladle stories in Chromium, and
`npm run test:e2e:engines` in Chromium, Firefox and WebKit; the config starts
Ladle itself, so there is nothing to run first. The merge gate and CI run
Chromium only; `e2e-engines.yml` runs all three nightly and on every tag, and a
tag cannot publish without green runs of both (`scripts/require-green-ci.sh`,
called from `release.yml`). The specs cover the gestures jsdom
cannot: gutter resize including pointer-capture tracking after the cursor leaves
the handle, cross-zone drag with escape-cancel and drop-outside, ResizeObserver
relayout on viewport change, insertion index against a pinned head, a seam
pushed past its clamp until the join arms, and — in `capabilities.spec.ts` —
keyboard move, flow mode, grid `overflowMode` and a drag held at a scrolling
container's edge. All three engines pass the pointer-capture cases unmodified.

Nothing listed here is uncovered. `e2e/tab-stack.spec.ts` closed the last one —
drop *intent*, "into the seam between B and C" versus "onto B itself" — which
was a library gap rather than a suite gap. It drives the band geometry a real
pointer resolves against, which jsdom has no layout to answer.

`e2e/focus-drag.spec.ts`, `e2e/snapshot-roundtrip.spec.ts` and
`e2e/stacking.spec.ts` close the three that were listed here. The stacking
specs hit-test with `elementFromPoint` rather than asserting z-index, because
what matters is what a pointer lands on: a nested container's affordance layer
must beat its parent's, and neither may swallow the pane content or a drag
handle beside it. The round-trip drives `serialize` / `deserialize` from the
page — `RecursiveSplit.stories.tsx` exposes them for it — since hydrating in
place makes the React layer rebuild against a store emptied underneath it,
which no headless test exercises.

One thing the suite surfaced that is worth knowing: the split story passes an
explicit `viewport` prop, so it never exercises the ResizeObserver path at
all. Reflow coverage has to use a ref-measured fixture.

## Strategy wrappers forward through one helper

`floating`, `desktop`, `page` and `warp` forward their inner strategy's hooks
through `forwardInner` (`src/layout/forward.ts`), each describing how its frame
differs — which children, which config, which state, and how a point moves.
`wrapper-forwarding.test.ts` fails when a wrapper drops a hook in
`FORWARDED_HOOKS` (2026-10-27). Still open:

- **Default drift, kept (2026-11-04).** `handleSize` defaults to 0 on
  floating, where the whole panel is the handle, and 22 on desktop, which
  draws a title band; repel's `gap` defaults to 8 because its job is spacing.
  Desktop's `resize` / `overflow` were renamed `resizable` / `overflowMode` the
  same day, with the old names deprecated until 3.0.

## Loose ends

- **Six large files are approved for splitting** (Mike, 2026-12-15), each once its
  scour area shows nothing open or in flight in `skulkr scour fix ls`. Lines
  as of 2026-12-18: `src/layout/warp.ts` 1,863 (`layout.warp`), `src/split.ts`
  1,186 (`core.split-snapshot`), `src/react/useContainerLayout.ts` 1,007
  (`react.workspace-focus`), `src/react/Container.tsx` 898 (`react.container`),
  `src/tear.ts` 789 (`core.tear-testkit`), `src/layout/page.ts` 761
  (`layout.pack-page`). warp becomes `src/layout/warp/`: `options.ts`,
  `map-result.ts`, `tilt.ts`, `swell.ts`, `bow.ts`, `invert.ts`, and
  `compose.ts`. Moving files can recut scour areas; follow the trap in `CLAUDE.md`.
- typedoc runs from a pinned `npx` install carrying TypeScript 6.0.3
  (`docs:api`), because it needs the compiler API that TypeScript 7 dropped.
  Move it back to a devDependency once typedoc supports TS 7. Still capped
  at 6.0.x in 0.28.20 (checked 2026-12-14).
- `scripts/strip-ladle-tsx.sh` (run from `prepare`) works around Ladle shipping
  raw `.tsx` in its typings, which fails typecheck under TS 7. Drop it once
  Ladle ships only `.d.ts` there. 5.1.1 is still the latest (checked
  2026-12-14).
- `applyReconfigure` merge-patches the container config, so a key from the
  abandoned strategy survives (a `grid` root's `cols` outlives the switch to
  `strip`). Deliberate — replacing wholesale would discard consumer intent like
  `gap` — and pinned by a test. Revisit only if a strategy ever rejects unknown
  keys.
- **A zoomed scroll frame resolves a container's percentage width and height against itself.**
  Under `view.scale < 1` with a `scrollRef`, `useZoomedScrollFrame`
  (`src/react/useContainerLayout.ts`) wraps the container in a clipping frame and
  makes the box absolute inside it, so `width: 150%` resolves against the frame
  instead of the container's parent, and the box draws smaller than it was
  authored (scour react.workspace-focus D101). Converting inline percentages is
  not enough: a className percentage is already pixels by the time
  `getComputedStyle` reads it. Needs a design pass on which element owns the
  authored box under zoom, done together with the frame's clipping (next entry).
  Same cause: `margin: auto` centering set by a CSS class is lost, because the box is
  already absolute when its style is read, so the margin comes back as pixels, not
  `auto` (scour react.workspace-focus D142, 2026-12-18).
  [Design](docs/superpowers/specs/2026-12-19-zoomed-scroll-frame-design.md) for both entries, approved 2026-12-19.
- **The zoomed scroll frame clips shadows the host would leave visible.**
  `zoomedScrollFrame` gives its frame `overflow: clip` at the scaled extent of the
  placements, so a pane's box-shadow past the container's edge disappears when
  `view.scale` drops below 1, although the README says clipping under `view` is
  the host's job (scour react.workspace-focus D104). First check whether current
  engines count a transformed box's pre-transform bounds toward scroll overflow,
  as the code comment claims; if they don't, the clip can go. Otherwise weigh
  `overflow-clip-margin` or a non-clipping footprint.
- **Toggling `hints.sizing` on a preset pane remounts its content.** The
  `MeasuredContent` wrapper comes and goes with it. Keeping it always mounted
  puts a `display: contents` div inside every `.windease-panel`, which broke
  `presets-dnd`'s `:scope > div[data-windease-drag-handle]` and would break
  consumer `.windease-panel > x` selectors, so it was left (2026-10-31).
- [ ] P3: Strict flatten splits judge fit inside the original slot alone, so a pane sized by a whole-row share (`size: 0.25`) or a row with automatic siblings is refused or admitted wrongly (scour core.split-snapshot D86). A correct check needs the parent row's extent in `SplitStrict` and a simulation of the whole row. (scour core.split-snapshot D86)
- [ ] Host-free wrap after a snapshot restore loses a floated pane's slot: floatContext (src/tear.ts) finds the floating strategy only via a mounted host or the lifecycle-keyed lastFloat cache, which hydrate resets, so stackNodes/splitInto before mount leave the saved position under the old child id (scour core.tear-testkit D76). Needs a store-level strategy registry or an explicit strategy argument. (scour core.tear-testkit D76)

## API vocabulary

- [ ] Wrap pane transfer isn't atomic: a node.moved observer that destroys the new wrapper between splitInto/stackNodes's two moves (src/store/wrap.ts moveIntoWrapper) leaves the first pane under a destroyed wrapper; fold into the atomic-command work (scour store_4 D87). (scour store_4 D87)

## Consumer evaluations, both closed

Two hosts were evaluated against windease and every gap either found has
shipped: a sidebar of resizable tool palettes (the weasel case) and an app
that already owns its workspace list and wanted geometry and gestures only
(`@weasel-js/labkit`). What they produced is in [`CHANGELOG.md`](CHANGELOG.md)
under 1.2.0 and Unreleased; the patterns they argued for — content sizing,
collapse, overflow policy, controlled child order, in-flow rendering — are
documented in the README.

Keep this section as the note that neither evaluation is a live workstream.
A third consumer is the thing that would earn a new one.

## Canvas-host ergonomics

Raised by klieg's tube lab (`packages/core/dev/tube-lab`), a WebGL consumer. It draws
its panels as scissor rects on one `WebGLRenderer`, so the canvas is one element
spanning the whole zone rather than one per window. Both ergonomics it asked for shipped —
`.windease-zone--unclipped` and `observePixelRatio`.

The lab no longer imports windease. Since `klieg@f441b90` (2026-08-22) it tiles
through `@weasel-js/labkit`'s `<Workspace>`, which brings windease in as its own
dependency, and reads each tile's rect back from the DOM instead of from
`placements`. Anything it asks for now arrives by way of labkit.

## Sixteen exotic tests fail on `main` [MED]

`WINDEASE_EXOTIC=1 npx vitest run exotic` on d80dd477 (2026-12-18, msb-uai): 16 of 2,690 fail, and nothing routine
runs them. Not yet known whether the tests or the code is out of date.

- `desktop.exotic.test.ts`, seven: at least four find window `z` one higher than expected (2 where the test says 1).
- `floating.exotic.test.ts`, three: `snapToPanes` corner targets.
- `grid/exotic.test.ts`, four: the hang tests, including the check that their subprocess harness works at all, so
  start there. `grid/timing.exotic.test.ts`, one: the 200-panel layout time.
- `pack.exotic.test.ts`, one: justified pallet rows within the bounded floor.
- In the browser (2026-12-19, on e874f1e9, both of two attempts each): `e2e/exotic-grid.spec.ts` "reordering icons moves them
  between cells on a full page" and "apps can reorder around fixed widgets on the page full by cells", and
  `e2e/exotic-board.spec.ts` "sweeping across the hand leaves its scroll where it was".
- Also in `e2e/exotic-board.spec.ts` (on 9b2702dd, five of five each): "right-clicking a card opens it in the lightbox" and
  "a tap can inspect the first fanned card without turning it". Both time out performing the click on a card in the hand, and
  the sweep above timed out on a mouse move there, so look for one cause first.

## Exotic presets: open questions [MED]

Rescued from the `exotic-layout-fixtures` handoff when that worktree was
removed; the branch itself is merged. The build status of the preset schema
lives in the phase table of
[`docs/superpowers/specs/2026-09-18-declarative-presets-design.md`](docs/superpowers/specs/2026-09-18-declarative-presets-design.md),
checked against the code on 2026-10-12.

Decided in conversation and recorded nowhere else:

- **The finish line** is that the schema expresses essentially every behavior
  the presets' products have, with stories drawing chrome only. "A key needs 2+
  presets" was rejected as the bar, though it is a fine order to start in.
- Presets are meant to become canned presets. Whether they ship publicly, out
  of `test-utils`, is undecided.
- Sample data (titles, content sizes, generated items, CSS) stays separate from
  mechanics, in code and in the story tabs.
- Desktop `overflowMode` defaults to `'scroll'`, today's behavior; presets opt into
  `'clip'`.
- Excel's preset scrolls both ways behind `sticky` headings (2026-10-26); the
  Exotic grid story gives any preset whose root sets `overflowMode: 'scroll'`
  a scroll box at its viewport.

Everything the design doc names is built, and a preset sets every key but
`drop.stack` (2026-11-06). Every grid, tree and desktop preset
declares its drags with `reorder`, and so do Exotic / Board's bands; Chrome's
tabs are a stack's band, drawn by the story, so the key does not reach them.

Open, grouped by what they touch:

- **grid** — capacity by width under fixed cells; pinned vs celled
  priority. Resize reach for flowed items under a row cap scans down from the
  span that starves the rest, and skips without repacking every span at which
  the free runs of each row and column, filled only as the rest's widths and
  heights can fill them, hold too little (`grid/room.ts`). That catches waste
  from sizes that don't tile the grid, not waste from first-fit order: 100
  panels alternating 10 and 8 wide in 24 columns still repack once per span
  between reach and bound. `CellPacker` (`cell-packer.ts`) keeps a bitmask per
  row since 2026-11-19, which halved that case from 360ms to 170ms a layout on
  teitou, with every reach unchanged (`scripts/bench-grid-reach.ts`, median of
  5). Lazy reach doesn't help while `AffordanceHandle` renders every handle's
  `aria-valuemax`, and whether a handle is emitted at all depends on reach.
  What is left is the repacking itself: one pack per candidate span, about
  20k packs and 583k `place` calls per layout in that case, nearly all on the
  rows axis.

  Replaying the previous span's pack does not cut it (tried 2026-11-30,
  counted on a Mac). The idea: shrinking `id` by one strip changes only that
  strip, so an item lands where it did before unless a block overlapping the
  strip comes first, and the replay tracks which cells differ from there on.
  On the cols axis this works but saves little: `place` calls fell from 583k
  to 544k. On the rows axis a one-row shrink moves everything below `id` up a
  row, so the differing cells grow through the whole grid and the replay ran
  7x slower than repacking. Whatever comes next has to handle translation, or
  bound the span without packing.
- **accepts and locks** — `accepts: false` and `lock.accept` both stay
  (accepts is drag-only); stack/split drops honor `accepts.kinds`, and count
  toward `accepts.max` only where they add a child. `lock: true` leaves out
  the `hide` axis, so an app that locks with `true` can still hide from a View
  menu; kept after weighing a breaking change to every axis (2026-11-04).
- **reorder** — a `<Zone>` whose config sets `reorder` or `raise` keeps the
  store's order unless `sort` is passed, and stays implicit (2026-11-04): opt-in
  would only ever be answered with `preserveStoreOrder`, and forgetting it
  reverts every drag. Press-and-hold to start a touch drag is
  `touchScroll: 'hold'` (2026-11-12); `<DragProvider touchHold>` tunes its
  450ms delay and 8px slop (2026-11-19). A held drag edge-scrolls its
  list through `scrollRef` with no touch-specific code: the gap was the story
  passing none (2026-11-12, e2e in `reorder-touch-hold.spec.ts`).
- **stack** — Stacked with `side` left/right gives vertical
  columns, which i3 has no equivalent for. `strict` never applies to
  drop-splits, since `DragProvider` carries no size.
- **view, tear, step/zoom** — persist `view` in snapshots? `<Panel container>`
  view/fit; pass scale to custom affordance renderers. The default body-size
  tear is huge (`tearSize` is the practical answer); a drag-start threshold.
- **packers** — per-box rotation greed can load less than upright (van 5/14 vs
  7; pallets on column/shelf).
- **elsewhere** — a viewport vs border-box zone makes rows 2px wider than a
  bordered zone; is that a library fix?
