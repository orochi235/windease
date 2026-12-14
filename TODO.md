# TODO

Future work, sectioned by item. Append new ideas here rather than scattering
them. Tag major items with `[HIGH]`, and ones worth doing but not next with
`[MED]`. What has already shipped is in
[`CHANGELOG.md`](CHANGELOG.md).

## Test-harness gaps

- **`grid.tracks.test.ts` asserts a wall-clock budget in the routine suite**
  (2026-12-13). "lays out a 200-column, 5000-cell sheet quickly" expects
  `run(...)` under 100ms. On keiei, under a sharded fleet run with several
  vitest processes on the node, it measured 107ms and failed the slice. The
  number depends on the machine and its load, not on the code. Either give it
  a budget a loaded slow node can meet, or move it to an `*exotic*` file so it
  runs only on demand. `grid.compact.test.ts` "lays out a resizable
  200-panel dashboard quickly" is the same kind (2026-12-14): 259ms against
  150ms in a fleet run, passing alone, and with no warm-up run before timing.

- **`exotic-trees.test.ts` "Emacs side windows" › "shifts the later slots down
  when a side window is deleted" fails** (2026-12-14, run with
  `WINDEASE_EXOTIC=1` at `a43e629`, before the store split): it gets
  `['imenu-list', 'treemacs']` where it expects `['treemacs', 'imenu-list']`.
  Closes when the slots shift as the test expects, or the test is shown wrong.

- **Duel-board drag tests are slow on CI's Linux WebKit: unconfirmed fix
  pending a CI run** (2026-11-12). On `main`, the drag tests took 11–18s each
  there (measured, `E2E probe` run 43310987042). In the traces, each Playwright
  click spent ~0.8s of its ~1s waiting for the land to read as stable, a
  single hover over the hand took 0.25–0.5s, a 24-step drag took ~2s, and the
  first hover over the hand in a test sometimes took 5–6s. That last is the
  "first ~5s with no frames" recorded on 2026-11-04: the stall comes with the
  first hover, not with a time after the story opens.

  The spec now strips box-shadows inside `.xb-root`, sets up mana with
  in-page clicks the way `draw` does, and drags in 8 steps instead of 24.
  Measured in Linux WebKit in Docker on a Mac (Playwright 1.64.1, arm64, 4
  CPUs), which reproduces CI's shape at about two-thirds of its times:

  | Block total (24 tests)                | Docker  |
  | ------------------------------------- | ------: |
  | `main`                                | 85.1s   |
  | shadows stripped                      | 67.4s   |
  | + in-page land clicks                 | 56.3s   |
  | + 8-step drags                        | 48.2s   |

  The drag tests went from 8–11s to 2.7–3.6s there. 72 runs passed in Docker,
  and 144 on the Mac across WebKit, Chromium, and Firefox. CI confirmed it
  (2026-11-12): on Linux WebKit the block's 24 tests took 132.2s before
  (probe run 43310987042) and 87.4s after (run 43321191057), the slowest test
  17.9s before and 8.8s after, all passing.

  What else was ruled out, measured in Docker unless stated: every other CSS
  effect (filters, gradients, masks, card art, corner radii, container
  queries) changed hover cost within noise; any blurred shadow, even 4px,
  costs as much as the full set, while a zero-blur shadow costs nothing. A
  production Ladle build cut only 8% of the block, and an instant turn
  animation about 3%.

  The cost that remains is the drag itself: each pointermove spends 60–130ms
  in script and forced layout in Docker, against 10–28ms on a Mac. The layout
  `useOverflowOrigin` forces is not an extra one (2026-11-12, measured on a
  Mac in Chromium with `e2e/overflow-origin-probe.spec.ts`): a 24-move sweep
  over the hand counts 23 layouts whether the hook writes 29 times or 6, with
  layout and script time unchanged within noise. It moves the frame's one
  layout earlier, so removing it would save nothing. What it did cost was
  correctness, now fixed: it scrolled for the hand's pinned top margin, and
  double-compensated a shrinking left margin at the far end of the scroll.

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
  which passes at once. The lint cannot tell either from a legitimate use.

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

- **A preset drop draws a split preview — shipped.** `<Zone>` and
  `<Panel container>` build the same `LayoutPreview` `<Container>` does from the
  intent their own hit-test resolved, so both the insertion gap and the split
  halves show under the cursor. `splitPreview` is a preset prop now, with the
  same three modes. `useDropPreview` (`src/react/dnd/useDropPreview.ts`) is the
  one place the bag is built; `presets.split-preview.test.tsx` and the preview
  block in `e2e/declarative-drop.spec.ts` cover it, driving the
  **Declarative / Drop intent** story's `splitPreview` toggle.

- **The presets edge-scroll — shipped.** `scrollRef` and `edgeScroll` are
  preset props, so a `<Zone>` reports its wrapper's offset to the geometry
  registry and registers the scroll bag `DragController` ramps against.
  `presets.scroll.test.tsx` covers both halves; the
  **Scrolling / Preset drag to the edge to scroll** story is what
  `e2e/capabilities.spec.ts` drives.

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
  (`src/react/useGesture.ts`). `cancelOnEscape` (`src/gesture-dom.ts`) is the
  window Escape binding all three use, and `watchRelease` beside it the window
  `pointerup` / `pointercancel` safety net (2026-11-04). All of it is public
  since 2026-11-30, with `useGesture`, so a function-form `affordances`
  renderer runs the same lifecycle (README, "Drawing your own seam").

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

Shipped. `npm run test:e2e` drives the Ladle stories in Chromium, Firefox and
WebKit; the config starts Ladle itself, so there is nothing to run first. A tag
cannot publish without a green run of it (`scripts/require-green-ci.sh`, called
from `release.yml`). The specs cover the gestures jsdom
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
`FORWARDED_HOOKS` (2026-10-27). `getDropPreview` goes through `forwardPreview`
instead, which runs the wrapper's own layout with the inner fast path swapped in
for `inner.layout` (2026-11-12). Still open:

- **No inner fast path is cheaper than its layout yet.** Grid's
  `getDropPreview` runs `gridStrategy.layout`, so through every wrapper the fast
  path measured within noise of the fallback (14–30 µs per preview layout, 40
  children, 2026-11-12). Forwarding pays off only once an inner strategy answers
  a preview with less work than a layout.
- **Default drift, kept (2026-11-04).** `handleSize` defaults to 0 on
  floating, where the whole panel is the handle, and 22 on desktop, which
  draws a title band; repel's `gap` defaults to 8 because its job is spacing.
  Desktop's `resize` / `overflow` were renamed `resizable` / `overflowMode` the
  same day, with the old names deprecated until 3.0.

## Loose ends

- typedoc runs from a pinned `npx` install carrying TypeScript 6.0.3
  (`docs:api`), because it needs the compiler API that TypeScript 7 dropped.
  Move it back to a devDependency once typedoc supports TS 7. Still capped
  at 6.0.x in 0.28.20 (checked 2026-11-19).
- `scripts/strip-ladle-tsx.sh` (run from `prepare`) works around Ladle shipping
  raw `.tsx` in its typings, which fails typecheck under TS 7. Drop it once
  Ladle ships only `.d.ts` there. 5.1.1 is still the latest (checked
  2026-11-19).
- **Every `REJECT` trace in `DragEngine.checkAccept` fires per pointermove
  sample**, not per hover transition — the per-frame chatter the tracing tenet
  in `CLAUDE.md` warns against. Left as is: those lines are the whole record of
  why a drop was refused, and `dnd` is off by default.
- `applyReconfigure` merge-patches the container config, so a key from the
  abandoned strategy survives (a `grid` root's `cols` outlives the switch to
  `strip`). Deliberate — replacing wholesale would discard consumer intent like
  `gap` — and pinned by a test. Revisit only if a strategy ever rejects unknown
  keys.
- **Toggling `hints.sizing` on a preset pane remounts its content.** The
  `MeasuredContent` wrapper comes and goes with it. Keeping it always mounted
  puts a `display: contents` div inside every `.windease-panel`, which broke
  `presets-dnd`'s `:scope > div[data-windease-drag-handle]` and would break
  consumer `.windease-panel > x` selectors, so it was left (2026-10-31).

## API vocabulary

- **`LayoutItem.meta` changes meaning at 3.0.** The placement bag is
  `item.placement` now, and `meta` a deprecated alias for it
  (`src/layout-node-adapter.ts`); in 3.0 `meta` carries `node.meta`, as
  `LayoutNode.meta` does, and `placementOf` (`src/layout/placement-of.ts`)
  drops its `meta` fallback (2026-11-19).
- **`transact` is a notification batch, not an atomic command.**
  `Store.transact` in `src/store.ts` never rolls back, and `transaction.end`
  now says `threw: true` when the callback threw, but there is still no
  surface for an operation that must apply wholly or not at all. Renaming the
  primitive `batch` and adding a validated command surface for atomic
  operations is a design call. (filed 2026-11-15 from automated review)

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

## Merging adjacent nodes

Filed as one question — "should adjacent nodes be able to merge?" — but it was
three unrelated features sharing a verb, and separating them was the point.
Coalescing shipped as `setAutoUnsplit` and seam join as `joinOnOvershoot`, since
renamed burying, `overshoot: 'destroy'` (2026-10-28);
tab-stacking is what is left.

- **Tab-stacking two panes into one — shipped.** `<Container stackOnDrop>`
  turns a drop in the middle of a pane into a tabbed stack. `resolveDropIntent`
  answers the hit-test, `store.stackNodes` does the wrap, `stackStrategy` shows
  the active child, and `useStack` is the tab model the consumer draws from.
  Documented in the README's Drag and drop section; `src/dnd/dropIntent.ts`,
  `src/layout/stack.ts` and `e2e/tab-stack.spec.ts`.

- **Burying panes by dragging a seam past a neighbor's floor — shipped.** A
  strip opts in with `overshoot: 'destroy'`; overshooting a floor by `buryThreshold`
  arms the gesture and releasing there closes the pane, with `lock.destroy` on
  the pane or any descendant refusing to arm. Documented in the README's Resize
  section; `src/layout/seam-bury.ts` and `e2e/seam-bury.spec.ts`.

All three have shipped. Drop-on-edge is what the intent hit-test was built for.


## Canvas-host ergonomics

Raised by klieg's tube lab (`packages/core/dev/tube-lab`), a WebGL consumer. It draws
its panels as scissor rects on one `WebGLRenderer`, so the canvas is one element
spanning the whole zone rather than one per window. Both ergonomics it asked for shipped —
`.windease-zone--unclipped` and `observePixelRatio`.

The lab no longer imports windease. Since `klieg@f441b90` (2026-08-22) it tiles
through `@weasel-js/labkit`'s `<Workspace>`, which brings windease in as its own
dependency, and reads each tile's rect back from the DOM instead of from
`placements`. Anything it asks for now arrives by way of labkit.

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
  heights can fill them, hold too little (`grid-room.ts`). That catches waste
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
