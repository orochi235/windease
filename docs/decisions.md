# windease decisions

Choices made on purpose, with the reason, so nobody "fixes" them. Open work is in [`TODO.md`](TODO.md).
A decision here changes only by a new ruling; add its date.

## Kept as they are

- **`applyReconfigure` merge-patches the container config**, so a key from the abandoned strategy
  survives (a `grid` root's `cols` outlives the switch to `strip`). Replacing wholesale would discard
  consumer intent like `gap`; a test pins it. Revisit only if a strategy ever rejects unknown keys.
  When a split changes grid dimensions and activates a carried track cap that conflicts with the
  carried `maxItems`, keep `maxItems` as the cap that was already in force (2026-12-28).
- **Toggling `hints.sizing` on a preset pane remounts its content**, because the `MeasuredContent`
  wrapper comes and goes with it. Keeping it mounted puts a `display: contents` div inside every
  `.windease-panel`, which broke `presets-dnd`'s `:scope > div[data-windease-drag-handle]` and would break
  consumer `.windease-panel > x` selectors (2026-10-31).
- **`insertionIndexByMidpoint` and `axisFromRects` stay unreplaceable.** `dropIntent` subsumes both,
  because replacing the resolver replaces the calls to them.
- **Wrapper defaults differ** (2026-11-04). `handleSize` is 0 on floating, where the whole panel is the
  handle, and 22 on desktop, which draws a title band; repel's `gap` is 8 because its job is spacing.
- **`accepts: false` and `lock.accept` both stay** (accepts is drag-only). Stack and split drops honor
  `accepts.kinds`, and count toward `accepts.max` only where they add a child. `lock: true` leaves out
  the `hide` axis, so an app that locks with `true` can still hide from a View menu; kept after weighing
  a breaking change to every axis (2026-11-04).
- **A drop asks the container its pane settles in** (2026-12-28). A `land` hook may send an arrival on to
  another container, and that one is asked as if the pane had been dropped there, beside the container
  the drop named. Refusing every redirect would break routing inboxes; asking only the named container
  let a drop into one that refuses drops. An `acceptPolicy: true` on the named container does not
  answer for the settled one.
- **A `<Zone>` whose config sets `reorder` or `raise` keeps the store's order unless `sort` is passed**,
  implicitly (2026-11-04). Opt-in would only ever be answered with `preserveStoreOrder`, and forgetting
  it reverts every drag.
- **`strict` never applies to drop-splits**, since `DragProvider` carries no size.
- **Desktop `overflowMode` defaults to `'scroll'`**; presets opt into `'clip'`.

- **A gesture released inside an open `store.transact` is not refused** (2026-12-28). `release()` answers
  true provisionally, and `onEnd` fires once, after the outermost call settles, with `'commit'` if the
  change stands and `'cancel'` if it was rolled back. Refusing would lose a permitted drop.

- **A flow pane is one box to a drop** (2026-12-30). A pane styled `display: contents` has the box around its
  content, and an inline pane that wraps has the box around its lines, holes included. A `visibility: hidden` pane
  takes no drop, even with a visible child. Seams come from those boxes, so blank space can go to another line's
  panes than CSS would say. Following each fragment took hundreds of lines for layouts no app has asked for; a
  scour defect about one is a dismissal, as is one asking back the reverted fixes for `react.dnd_2` D235, D240, D242, and D246.
  The browser's paint stack says which of several overlapping panes is on top.
  On 2027-01-01, the flex line and CSS grid track simulation that had come back was removed again.
- **A split's wrapper is not held to a turned pane's cross extent** (2026-12-30). A turned pane stops at
  its footprint, and the wrapper that replaces it carries only an aspect, so it grows with its slot. It
  now holds several panes, and a cap would take a new hint (scour `core.part2_2` D259).

- **Choices made while building transactions** (2026-12-15).
  - A loop stopped by `event-loop` still delivers the owed `transaction.end`, or a history listener would never record again.
  - A turn's frame is written without a transaction, since it cannot fail; a finished turn gets one.
  - A drop refused at commit emits no begin/end pair (it used to emit an empty one).
  - `flushNow` from a policy is refused too, since it runs subscribers.
  - A placement owner that a listener locks, moves or replaces mid-drag is still skipped.
  - `container-host/placement.ts` keeps its rechecks: owners run inside the transaction and may write.

- **Beside a fill pane, an unsized pane splits the rest with it** rather than claiming a mean share (2026-12-24). In a
  squeezed row, only a seam touching the fill pane still pins the other panes; nothing else can keep the row still.

- **A nested container is hit where it belongs, not where a preview pushed it** (2026-12-24): `hitTargetAt` applies each
  container's `childPoints` map down the tree. A tear still aims at the raw pointer. A CSS transform on a pane is not
  displacement, so such a pane is hit where it is drawn. Flow containers have no layout to compare with and map nothing.

- **What a canceled drag puts back** (2026-12-24, `src/drag-log.ts`). It covers everything the built-in handle drags: seams, grid
  tracks and spans, desktop windows (moves too), and workspace roots. A value the app changed mid-drag is kept,
  key by key inside a config or a size. For a pane its owner commits, the drag's values are those it handed over and the owner's first
  change after a handoff, which can be a clamped one. A drag cut short by a changed tree or a vanished seam keeps its sizes
  and sends `seam.resized`. Arrow keys are not undone by Escape. An app's own seam calls `restoreSeam`.

## Exotic presets

- **The finish line** is that the schema expresses essentially every behavior the presets' products
  have, with stories drawing chrome only. "A key needs 2+ presets" was rejected as the bar, though it is
  a fine order to start in. The build status is the phase table of
  [`superpowers/specs/2026-09-18-declarative-presets-design.md`](superpowers/specs/2026-09-18-declarative-presets-design.md).
- Whether presets ship publicly, out of `test-utils`, is undecided and untracked (2026-12-22).
- Sample data (titles, content sizes, generated items, CSS) stays separate from mechanics, in code and
  in the story tabs.
- Every grid, tree and desktop preset declares its drags with `reorder`, as do Exotic / Board's bands;
  Chrome's tabs are a stack's band, drawn by the story, so the key does not reach them.

## Reading a red e2e run

- **A red run whose failures move when you re-run it is the machine, not your change.** Under load past
  roughly twice the core count, failures wandered between runs; `--workers=2` didn't help, and one spec
  alone always passed. The converse: one test failing every run on an idle fleet is not load. Repeat it
  alone with `--repeat-each 60 --workers 8` and read the failing trace.
- `scripts/flake-census.mjs` repeat-runs the suite in `idle` and `loaded` arms and ranks tests by failure
  rate. Its first census (af9b064, 2026-11-07) found nothing to rank; a loaded run once lost Ladle's dev
  server and studio's onto agent, so the loaded arm defaults to one spinner per core.
- Modes seen: a story-load margin (now a 30 s condition wait in `e2e/fixtures.ts`), a whole-test timeout
  from a call that never resolves (starvation; a bigger budget only makes it slow), and a geometry read
  mid-layout, the one that looks like a real regression. The rule against that last one is on `boxOf` in
  `e2e/fixtures.ts` and enforced by `e2e/raw-geometry.grit`.
- On a Mac, WebKit fails five tests that GitHub's Linux passes: `grid-sticky:26`, `pages:226`, `strip-oversize:11`,
  `strip-seam-reach:99`, `strip-sticky:33` (2026-12-29). Linux WebKit runs on a Mac in the
  `mcr.microsoft.com/playwright` image (arm64), against Ladle on the host. Copy `e2e/` in rather than mounting it, since a
  mount served a cut-off file. A Ladle left running can serve old code: start a new one after an edit.

## Shared workspace ceiling suppliers

Ceiling fitting first finds the most coverage permitted by the floors. For a
fixed choice of stacked suppliers it minimizes movement by sizing priority,
then compares relative changes among positive unlocked sidebars from largest
to smallest. Growth and shrinkage both count, so a sidebar in one row may give up
room to keep growth even in another. The coverage search can prune a branch once its upper bound
matches the fit already found.

Before improving the split, the solver keeps locked sidebars at their starting
sizes if it can retain coverage. It tries the locks together, then individually.


Starting with that fit, the solver tries replacing one stacked supplier at a
time. It keeps an improvement to the full sizing objective and stops after a
pass without improvement or after one pass per stacked column. Joint supplier
swaps can yield a better split. Bounding this second search keeps it from
enumerating all combinations merely to improve an already feasible split.

## Workspace sizing under a transform

When a seam drives only one dimension of a transformed root, the requested extent is a ceiling in workspace coordinates. The workspace uses the widest local size that fits. If the cross extent alone makes the ceiling unattainable, it keeps the tried size with the smallest footprint. It keeps the stored `hints.size` as requested.

The workspace measures automatic cross sizing in the DOM adapter before committing a local size. Trial sizes use the same projection as derived minimums and maximums. Wrapping may leave some room unused when increasing the local width would jump the footprint past the ceiling.

## Workspace seam clipping

Workspace seams, box pointer tracking, and drop targets are clipped to the bounding rectangle of each transformed CSS clip.
Pointer tracking also applies each shape’s bounding rectangle in the element’s local frame.
For a one-axis overflow clip, a quarter turn swaps the clipped screen axis.
An oblique band that is unbounded on both screen axes adds no rectangular clip.
Rounded, concave, and slanted clips can leave excess seam outside the shape.
Unresolved CSS clips, including `url()` references, are traced and skipped.

### Accessibility range for unbounded separators

An unbounded pixel separator exposes a finite ARIA maximum based on the strip reach probe.
Its value text gives the current size in pixels, and End leaves the size in place.

### 2026-12-29 — Admission of mixed controlled drops

Store-backed owners run before host-backed owners at release. The drop checks
and can roll back the store-backed writes before passing the prepared orders
to the host. Once host callbacks start, their own writes are actions of the
host, whose state is outside the drop transaction's rollback.

Host-backed order callbacks are queued after admission and run before the drag's
end notification once the outermost transaction stands. A rollback of the drop's
savepoint discards the callback. Recipients are taken from the admitted result,
including the requested destination when its order changed. If a redirect has
no host recipient, the store applies the admitted drop. If later work changes
the pane’s lifecycle, parent, cell, a relevant order, or an owner registration,
the proposal is discarded. A registry identifies the registered callback. A
plain move resolver may bind a fresh callback, so settlement checks that it
still resolves a host owner and invokes the current callback. Callback writes share a separate transaction. If a callback throws,
those writes roll back and the error is traced.

### Compact grid admission with fixed columns

Admission skips packing when every explicit cell is in range, the item cap
allows the whole row of items, and there is no row cap. With a row cap and unit
items, every pane fits if each column can hold its explicit items and the grid
has room for the total count. Other compact grids still use the packer so
admission preserves its answer for spans, capacity priority, and displacement.

### Workspace separator values

A workspace separator reports its position within the room its pair shares, in start-to-end order. A stacked neighbor can hold the flexible pane at a constant extent while the separator moves past that extent. The range includes that travel for keyboard and pointer input.

### Geometry for keyboard moves

A headless host can pass the same geometry source to move resolution and commit. Commit reads the source’s active drag at the time of application. After a reparent, visibility inside the moved branch comes from the destination layout because its old rectangles describe a different parent.


## 2026-12-30 — Store-backed order owners refresh on registration

Hover reuses a store-backed owner’s answer while the planned drop and tracked
trial inputs agree. The store cannot observe external state captured by an
order callback. Re-register the owner when an external input changes so a
resting hover updates. Release runs fresh admission and commits the current
order. This keeps recurring hover samples from redoing identical trials.

## Raising a pane in multiple views

Only views admitting the pane participate in its raise. The default admitting view supplies the raise mode when configured. A pane already on top in every admitting view keeps its rank. Otherwise the shared rank clears the peers in all participating layers, including held ranks of hidden siblings.

When a pane shares rank-based and order-based floating views, raising it writes
its rank and moves it in child order in one operation. A tiling view alongside
a desktop does not by itself cause a reorder.


## Focus cycling with stale branches

A stale leaf uses the smallest ancestor with a current rectangle as its cycle
block. The block participates in the spatial order at that rectangle, and its
leaves follow the local layout traversal. If the branch has no current ancestor
rectangle, its root follows the spatial entries in traversal order.

### 2026-12-30 — Placement when a child takes over a slot

A strategy can return a placement patch from its pure `renameChild` hook.
A patch that writes a key declared by the float hook carries the position
through a split, stack, or unsplit without a viewport and takes precedence
over repositioning with `float.place`.
Unsplit projections apply the same patch to the survivor.

### Child order after late shadow attachment

Browsers do not report an open shadow root being attached. A child registry
rediscovers roots at its next snapshot, shell resize notification, or host
interaction. An idle page can keep the previous order until one of those
signals. Once the root is found, mutation and slotchange listeners follow it.

### Collapse acceptance uses frozen rounds

A probe can ask whether a sibling accepts the drag. Every probe in a round
reads the verdicts the preceding round kept, with unanswered targets treated
as refusing. Newly discovered and invalidated targets share one worklist.
The round publishes its answers together. A verdict that would change twice
in one settle holds at refused until an external input invalidates it.
Hover, preview, direct acceptance questions, and release settle by this rule.

A split uses the default host when more than one view places its target. If the
default host does not place it, the newest view that does supplies the split
mode and strict geometry.

## 2026-12-30 — A boxless grip claims its touch on press

Browsers ignore `touch-action` on inline and `display: contents` elements. Windease used to force a box onto such a
grip and watch everything that could change its display; about 40 scour defects came of it, and a rule added through the
CSSOM still went unseen. Now the press reads the style once and cancels the touch's moves. Do not bring back forced
boxes or display watchers.

The non-passive listener is on the grip, or on the pane's wrapper under `reorder: 'handle'`, never on the window, where
it would make every scroll of the page wait on script. The cost is that a `<DragHandle>`, `draggable` preset or
`reorder: true` pane styled `display: contents` scrolls under a swipe; a scour defect asking for that is a dismissal.

### Desktop Close respects subtree destroy locks

A desktop offers Close only when the window can be hidden and every node in
its subtree can be destroyed. The request checks the same locks when pressed.
