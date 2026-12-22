# windease decisions

Choices made on purpose, with the reason, so nobody "fixes" them. Open work is in [`TODO.md`](TODO.md).
A decision here changes only by a new ruling; add its date.

## Kept as they are

- **`applyReconfigure` merge-patches the container config**, so a key from the abandoned strategy
  survives (a `grid` root's `cols` outlives the switch to `strip`). Replacing wholesale would discard
  consumer intent like `gap`; a test pins it. Revisit only if a strategy ever rejects unknown keys.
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
- **A `<Zone>` whose config sets `reorder` or `raise` keeps the store's order unless `sort` is passed**,
  implicitly (2026-11-04). Opt-in would only ever be answered with `preserveStoreOrder`, and forgetting
  it reverts every drag.
- **`strict` never applies to drop-splits**, since `DragProvider` carries no size.
- **Desktop `overflowMode` defaults to `'scroll'`**; presets opt into `'clip'`.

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

## Not built until someone asks

- **Zone roles.** An app keeps its own ids for "main" and "dock"; `store.getRoot` and `moveNode` cover
  "which zone has focus" and "promote to main". If apps keep writing the same lookup, the step is
  `hints.role` on a root (free-form, never interpreted, carried by snapshots) and
  `store.rootWithRole(role)`. Name it on `hints`, not `meta` (app data) or `kind` (chrome dispatch). A
  dock that follows the focused root is a separate step that needs a design: `<Workspace>` would start
  placing roots, which today only the app's CSS does.
- **Input binding from `@weasel-js/gestures`.** It answers "which input happened and what is bound to
  it", which windease has no vocabulary for, but not the in-flight half (intent from geometry, gated by
  locks). The trigger is a consumer asking to *rebind* a gesture. Against it: `@weasel-js/labkit` already
  depends on windease, so the dependency would run both ways across one repo boundary. Worth stealing
  regardless: the `GESTURE_DESCRIPTORS` shape, one table every consumer reflects off.
- **A new consumer evaluation.** Two closed (the weasel tool-palette sidebar and `@weasel-js/labkit`);
  a third consumer is what would earn one. klieg's tube lab now reaches windease only through labkit.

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
