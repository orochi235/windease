# windease TODO

Open work for windease. Finished work is deleted, not ticked: `git log` is the archive, and
[`CHANGELOG.md`](../CHANGELOG.md) says what shipped. Standing decisions that are not open work live in
[`decisions.md`](decisions.md). When work merges, retire its entry here in the same change.

Priority tags:
- **(P1)** — the library gives two answers to one question: a preview, an accept check, and a commit
  disagree, or a structure keeps producing the same defect
- **(P2)** — broad reach, or likely to cause friction
- **(P3)** — specialized, or resting on a foundation not built yet

Owner tags, after the priority:
- **[agent]** — an agent can take it alone, making any engineering call inside it
- **[maintainer]** — needs the maintainer: a look, name or feel he reserved, hands-on tuning, a ruling
  to revisit, or hardware or an account only he has
- **[recheck]** — unsure which; the next pass settles it
- **[waiting]** — nothing to do until something outside happens

`[scour]` after the tags marks a structural change the skulkr defect data says would end a recurring
cluster. `skulkr cause show <id> --tenant windease` lists a cause's defects, and `skulkr cause close <id> --in <sha>`
records its fix. Counts are of defects found before the fixes of 2026-12-17/18, so re-read them first.

---

## Scour causes

- **(P2) [waiting] The defect counts behind ten structural fixes have not been re-read.** Each was
  counted before it was built; re-read once scour's areas have delved the merged code. Drop projection
  (`scripts/defect-patterns/drop-projection.py`, about 18% of library defects), one answer to whether a
  pane is showing (`scripts/defect-patterns/showing.py`, 371 of 4,228), and reentrancy in `src/store`
  (159 of 312 undismissed, 2026-12-15, from `.scour/defects/` and
  `~/.local/state/skulkr/windease/categories.json`). By keyword over cause and claim: strategy wrappers
  (about 80; `mirror.ts`, `warp.ts`, `page.ts`, `strategyId`, sticky, `buryTravel`, `GRID_SEAM_BANDS`),
  one layout-input builder (about 60; `nodeToLayoutItem`, natural, measured, collapse, viewport),
  one pointer session (60–90; pagehide, blur, pointer capture, Escape, teardown), derived pins (about
  130; pin, slot, `childOrder`, clamp), store views (about 120; truth, published, withheld, throttle),
  coordinate spaces (about 215; scroll offset, ancestor transform, footprint, shadow root), and
  replacing a slot (45; zoom, `activeId`, wrapper, unsplit). 107 observer and listener causes were filed
  outside `reentrancy`, so the store measure undercounts by category.
  Closes when each count is re-read and a new cluster is either filed here or ruled not structural.

## Capabilities

- **(P3) [agent] `hints.minSize` and `maxSize` make an app state both axes.** Strip already reads each axis
  alone, but the types want `w` and `h`, so apps write `{ w: 180, h: 0 }`, and `h: 1e6` (x-helm) or
  `h: Infinity` (lexitron), which a JSON snapshot saves as `null`. Loosening the type changes what a
  strategy reads, so it needs a README note.
  Closes when a one-axis limit typechecks and every reader honors it.
- **(P3) [agent] A grid can't take its cell height from its cell width.** `cell.h` is a fixed number, so
  portfolio's `planTileGrid` runs the strategy once to learn the column width, then sets a row height of
  0.62 of it between 250 and 320 px. Its `planSquareGrid`, and transom's inbox grid, do their own arithmetic
  to get square cells between a smallest and a largest size.
  Closes when `cell` takes a ratio with a floor and a cap, and a story shows square cells at any width.
- **(P3) [agent] A pane can't fold to its header and reopen at its old size.** `placement.size` and `share`
  outrank `hints.sizing`, so collego's `SideStrip` moves the share into `meta`, clears it, and swaps the
  hints, then puts it all back. A collapse policy covers only empty containers.
  Closes when folding a strip pane is one write that leaves its stored size in place.
- **(P3) [agent] A host that uses the strategies without a store rewrites the rect arithmetic.** Transom has
  the nearest rect in a direction (`src/nav/neighbor.ts`, the same scan as `directional` in
  `src/focus/resolve.ts`, which needs a store), the rect under a point, and the union of rects; astv has
  its own union.
  Closes when the core exports all three over plain rects, and `resolveNavigation` uses the first.
- **(P3) [agent] A packer can't choose its own width for a target shape.** Astv's `packBoxes` runs shelf,
  column, or skyline at up to about 25 widths, or more for wide sets, and keeps the block closest to an
  aspect ratio.
  Closes when a packer takes a target aspect in place of a width, or the maintainer rules it the app's job.
- **(P3) [maintainer] A host that isn't the DOM gets no settle animation.** Panes glide only in React
  (`src/react/useSettle.ts`), so transom's WebGL wall keeps its own `createGlides`: a rect that eases to a
  new target from wherever it had got to. The maintainer to say whether that belongs in the core.
  Closes when the core offers it as a pure function of time, or the maintainer drops it.
- **(P3) [agent] An app can't ask which root is its "main" or its "dock".** It keeps its own ids, and
  `store.getRoot` and `moveNode` do the rest, so a generic "Send to main" command can't be written.
  Proposed: `hints.role` on a root (free-form, never interpreted, carried by snapshots) and
  `store.rootWithRole(role)`, with a defined answer when two roots hold one role. It goes on `hints`, not
  `meta` (app data) or `kind` (chrome dispatch).
  Closes when a root's role survives a snapshot round trip and the store finds the root by it.
- **(P3) [maintainer] A dock can't follow the focused root.** `<Workspace>` would have to place roots, which
  today only the app's CSS does, so it needs a design first.
  Closes when a story shows a dock following focus between two roots, or the maintainer drops it.
- **(P3) [maintainer] An app can't rebind a gesture or a key.** A seam drag starts because `pointerdown` is
  wired to a handle, and the keys are literals in `src/react/focus/FocusProvider.tsx`,
  `src/react/AffordanceHandle.tsx`, `src/react/affordances.tsx`, and `src/gesture-dom.ts`.
  `@weasel-js/gestures` has the grammar (`alt+drag.seam`), the matcher, and `describeRoute`, and depends only
  on `@weasel-js/registry`, so using it makes no package cycle. It has no part in a drag once started:
  intent from geometry, gated by locks, stays here. The maintainer to say whether windease takes it as a
  runtime dependency or keeps its own table in the shape of `GESTURE_DESCRIPTORS`.
  Closes when one table declares every gesture and key, and an app can replace an entry.

## Tests

- **(P3) [maintainer] An inline drag grip has never been swiped on a real iPhone or Firefox for Android.** Such a grip
  now claims its touch on press, and no tool here can send either browser a real swipe.
  Closes when a swipe on an inline `<DragHandle>` drags on an iPhone, or the failure is fixed.

- **(P3) [waiting] Firefox's `page.goto` threw `NS_ERROR_FAILURE` once.** Opening `grid--dock` in
  `openStory`, in a full fleet run at ad3e041 (2026-11-19); it passed on retry, and nothing says whether
  it is load or Ladle's dev server.
  Closes when it recurs and is diagnosed, or on 2027-02-22 if the nightly engines run hasn't seen it again.

- **(P3) [agent] `resting-pointer.spec.ts:108` was flaky in WebKit** in run 52435353663 (2026-12-29). Cause unread.
  Closes when the trace is read and the cause fixed or filed.
- **(P3) [agent] No test covers a pager inside a desktop's icon layer.** Fix run 470 judges a shaded window by the
  desktop's own page rather than its icons' page (2026-12-29).
  Closes when a test shades a window over icons on another page.

## Performance

- **(P3) [maintainer] Grid resize reach repacks the grid once per candidate span.** 100 panels
  alternating 10 and 8 wide in 24 columns take 170 ms a layout on teitou (`scripts/bench-grid-reach.ts`,
  median of 5, 2026-11-19): about 20k packs and 583k `place` calls, nearly all on the rows axis.
  `grid/room.ts` skips spans whose free runs can't hold the rest, which catches waste from sizes that
  don't tile, not from first-fit order. Lazy reach doesn't help while `AffordanceHandle` renders every
  handle's `aria-valuemax`. Replaying the previous span's pack was tried and failed (2026-11-30): on rows
  a one-row shrink moves everything below up a row and the replay ran 7x slower. Whatever comes next has
  to handle translation, or bound the span without packing. Mike to say whether a design pass is worth it.
  A `compact: 'up'` grid pays more since abffc703 (2026-12-13): its reach lays the whole grid out per
  candidate span. `grid/timing.exotic.test.ts` "lays out a resizable 200-panel dashboard quickly" took
  0.7 ms before it and 165 ms after, against a 150 ms budget left in place on purpose, so
  `npm run test:exotic` fails on it until this closes. `grid/exotic.test.ts` "a resizable 200-panel
  celled dashboard under a row cap lays out in under 100ms" passes alone but took 137 ms on teitou
  beside another fleet job (2026-12-22).
  Closes when that case takes under 50 ms a layout on teitou, or Mike drops it.
- **(P3) [maintainer] A zone sized by its viewport lays out rows 2px wider than a bordered border-box
  zone.** `viewport` is both the size the strategy gets and the element's CSS width and height
  (`ZoneShell.tsx`, `Container.tsx`), and `styles.css` makes `.windease-zone` a border box, so a 1px
  border takes 2px the layout still counts, and the far edge is clipped. A zone that measures itself lays
  out in its content box (cause read in the code, 2026-12-25). To rule: which size `viewport` names,
  the content box, so a bordered zone draws 2px bigger outside, or the outer box, so its rows get 2px less.
  Closes when the same children in both zones lay out rows of the same width.

## Maintenance

- **(P3) [waiting] typedoc runs from a pinned `npx` install carrying TypeScript 6.0.3** (`docs:api`),
  because it needs the compiler API TypeScript 7 dropped. Still capped at 6.0.x in 0.28.20 (2026-12-28).
  Closes when `docs:api` runs typedoc from a devDependency.
- **(P3) [waiting] `scripts/strip-ladle-tsx.sh` (run from `prepare`) strips raw `.tsx` from Ladle's
  typings**, which fail typecheck under TS 7. 5.1.1 is still the latest (2026-12-28).
  Closes when a Ladle release ships only `.d.ts` there and the script is deleted.
- **(P3) jsdom is held at 30.** jsdom 31 answers `getComputedStyle` with empty values for an element outside
  the document, as browsers do, and 60 unit tests measure one, 42 of them in `src/react/view-dom.test.ts`.
  A few others expect the old spelling of a style (`0 0`, now `0px 0px`). `src/react/stylesheet-watch.test.ts`
  hears one report too many, cause unread. Closes when those tests attach what they measure and jsdom is current.
- **(P3) [waiting] `overrides` forces Ladle's `koa` to 3.x**, since 2.x has no fix for GHSA-hmmp-q352-cg4j
  and Ladle 5.1.1 still asks for 2.x (2026-12-28). Closes when a Ladle release asks for 3.3.1 or later
  and the override is deleted.
- **(P3) [waiting] Five apps clear the main pane's stored width in a store listener**, which `placement.fill` makes
  needless: x-helm (its commit 41ec23f; it has no remote), kouhai, lexitron, collego, and astv. Those repos need the
  maintainer's go-ahead. Closes when a windease release carries `placement.fill` and each app has dropped it.
- **(P3) [agent] Five scour area names have drifted.** `react.gesture-binding` no longer fits what it holds, and
  `skulkr area migrate --dry` lists four others (2026-12-24). Closes when that command lists none and the name fits.
