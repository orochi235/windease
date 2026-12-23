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
cluster. `skulkr causes <id> --tenant windease` lists a cause's defects, and `--done <id> --in <sha>`
records its fix. Counts are of defects found before the fixes of 2026-12-17/18, so re-read them first.

---

## Scour causes

- **(P1) [agent] [scour] Strip resize limits have formulas of their own.** Seam limits, steps, and
  travel are worked out per resize mode in `src/layout/strip/bounds.ts` and `src/layout/strip/drag/`,
  and must agree with the layout; 136 defects (`resize-arithmetic-apart-from-layout`, read
  2026-12-19). Proposed: find them by laying out candidate sizes, as a grid's `spanReacher` mostly does.
  Closes when `skulkr causes --done resize-arithmetic-apart-from-layout` is recorded against the fix.
- **(P1) [agent] [scour] Each caller looks up a container's strategy in its own order.** `policyWorld`
  (`src/move.ts`), `splitDockingFrom` (`src/dnd/DragEngine/tree.ts`), `floatContext` (`src/tear/`), and
  `focusLayoutInputs` (`src/focus/strategy-visibility.ts`); 33 defects
  (`strategy-resolved-from-many-registries`). Proposed: one lookup by container. It also settles
  core.tear-testkit D76: after a snapshot restore, `stackNodes`/`splitInto` before mount lose a floated
  pane's saved position, because `floatContext` finds the floating strategy only through a mounted host
  or the lifecycle-keyed `lastFloat` cache that hydrate resets.
  Closes when the cause is recorded done and a headless test wraps a restored floated pane and keeps its slot.
- **(P2) [agent] [scour] A drag keeps its last hover until something asks it to look again.**
  `resample` and `refreshHoverGeometry` in `src/dnd/DragEngine/engine.ts`; 32 defects
  (`hover-needs-explicit-invalidation`). Proposed: sample every frame of a drag, if the cost allows,
  since the DOM reports no event for some of what can change the answer.
  Closes when the cause is recorded done.
- **(P2) [waiting] The defect counts behind ten structural fixes have not been re-read.** Each was
  counted before it was built; re-read once scour's areas have delved the merged code. Drop projection
  (`scripts/defect-patterns/drop-projection.py`, about 18% of library defects), one answer to whether a
  pane is showing (`scripts/defect-patterns/showing.py`, 371 of 4,228), and reentrancy in `src/store`
  (159 of 312 undismissed, 2026-12-15, from `.skulkr/defects/` and
  `~/.local/state/skulkr/windease/categories.json`). By keyword over cause and claim: strategy wrappers
  (about 80; `mirror.ts`, `warp.ts`, `page.ts`, `strategyId`, sticky, `buryTravel`, `GRID_SEAM_BANDS`),
  one layout-input builder (about 60; `nodeToLayoutItem`, natural, measured, collapse, viewport),
  one pointer session (60–90; pagehide, blur, pointer capture, Escape, teardown), derived pins (about
  130; pin, slot, `childOrder`, clamp), store views (about 120; truth, published, withheld, throttle),
  coordinate spaces (about 215; scroll offset, ancestor transform, footprint, shadow root), and
  replacing a slot (45; zoom, `activeId`, wrapper, unsplit). 107 observer and listener causes were filed
  outside `reentrancy`, so the store measure undercounts by category.
  Closes when each count is re-read and a new cluster is either filed here or ruled not structural.
- **(P3) [agent] Strict flatten splits judge fit inside the original slot alone.** A pane sized by a
  whole-row share (`size: 0.25`) or a row with automatic siblings is refused or admitted wrongly
  (scour core.split-snapshot D86). A correct check needs the parent row's extent in `SplitStrict` and a
  simulation of the whole row.
  Closes when a strict flatten split of a share-sized pane, and of one beside automatic siblings, agrees
  with the layout that results.

## Tests

- **(P2) [maintainer] Two exotic Pixel reorder tests fail on `main`, because two rulings disagree.**
  `e2e/exotic-grid.spec.ts` "reordering icons moves them between cells on a full page" and "apps can
  reorder around fixed widgets on the page full by cells", every engine. core.containers D61 (f358afa2)
  made `drop: { cell: true, fit: 'refuse' }` require a vacant cell for in-grid moves too, so the Pixel
  page refuses a drag onto another icon. nuts.grid-scenarios D49 (953310f7) built `pixelPageOrder` to
  deal icons around an insertion seam on that page, and only its unit test, which injects an `insert`
  intent, ever reaches it. Mike to say which holds for the Pixel page: arrival-only cells (0575c74b had
  that, as `requireCell: true`), a `dropIntent` that turns an occupied icon cell into a seam, or the
  refusal, with these two tests rewritten to expect it. The rest of `npm run test:exotic` passed
  (2026-12-22) but for the Dockview entry below and the grid timing budgets under Performance.
  Closes when `npm run test:exotic` passes on `main`.
- **(P1) [agent] A Dockview tab dropped on a group's center is sometimes split out instead.**
  `e2e/exotic-trees.spec.ts` "an inactive Dockview tab label can be dragged to another group" failed on
  all three engines in a full exotic fleet run (studio, 2026-12-22); alone on this machine it fails in
  Firefox every time, in WebKit about half the time, and passes in Chromium. At the drop point, the center
  of `group-3` measured before the drag, `group-3` sometimes "cedes to branch-0's split of branch-0.1"
  (`dnd` trace), and the tab lands in a new split. Which way it goes depends on the preview the previous
  hover drew, so the point is read against a displaced layout.
  Closes when the test passes on every engine across five repeats.
- **(P3) [waiting] Firefox's `page.goto` threw `NS_ERROR_FAILURE` once.** Opening `grid--dock` in
  `openStory`, in a full fleet run at ad3e041 (2026-11-19); it passed on retry, and nothing says whether
  it is load or Ladle's dev server.
  Closes when it recurs and is diagnosed, or on 2027-02-22 if the nightly engines run hasn't seen it again.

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
- **(P3) [agent] A packer that rotates boxes greedily can load fewer than it would upright.** The van
  fixture loads 5 of 14 rotated against 7 upright; pallets on column and shelf packers do the same.
  Closes when no packer fixture loads fewer boxes with rotation on than with it off.
- **(P3) [agent] A zone sized by its viewport lays out rows 2px wider than a bordered border-box
  zone.** Found while building the exotic presets; the cause is unread.
  Closes when the same children in both zones lay out rows of the same width.

## Maintenance

- **(P3) [waiting] Four large files are approved for splitting** (Mike, 2026-12-15), each once its scour
  area shows nothing open or in flight in `skulkr scour fix ls`. Lines on 2026-12-22: `src/split.ts`
  1,076 (`core.split-snapshot`), `src/react/Container.tsx` 1,008 (`react.container`),
  `src/layout/page.ts` 909 (`layout.pack-page`), and `src/react/useContainerLayout.ts` 857
  (`react.workspace-focus`). Split them as `src/layout/warp/` and `src/tear/` were, keeping the old file
  as a barrel, and follow the area-recut trap in `CLAUDE.md`.
  Closes when all four are directories behind barrels.
- **(P3) [waiting] typedoc runs from a pinned `npx` install carrying TypeScript 6.0.3** (`docs:api`),
  because it needs the compiler API TypeScript 7 dropped. Still capped at 6.0.x in 0.28.20 (2026-12-14).
  Closes when `docs:api` runs typedoc from a devDependency.
- **(P3) [waiting] `scripts/strip-ladle-tsx.sh` (run from `prepare`) strips raw `.tsx` from Ladle's
  typings**, which fail typecheck under TS 7. 5.1.1 is still the latest (2026-12-14).
  Closes when a Ladle release ships only `.d.ts` there and the script is deleted.
