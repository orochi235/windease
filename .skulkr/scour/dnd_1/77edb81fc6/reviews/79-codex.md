## Release can refuse a drop the front modal accepted
- where: src/dnd/DragEngine/engine.ts:753 (drop)
- scenario: Mount two drop layers for the same container, one inside a native modal and a newer one behind it. Give both the same insert intent, with the modal policy accepting and the background policy rejecting. The release sample arms the modal offer, then gesture.release rechecks permission outside the modal scope and sees the background policy. The drop should use the modal layer through revalidation and commit. The pointer recheck has its own scope, which also ends before commit planning reads the layer again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: modal scope ends at sampling
- confidence: sure

## A hover marker can move from the front modal to a background copy
- where: src/dnd/DragController.ts:531 (requestFrame)
- scenario: Register the same container in a modal and a newer copy on the page behind it. While hovering the modal copy, the in-scope subscriber stamps that copy. In the same frame, reflectHover runs again after sampleFrame has restored the previous modal scope. elementOf then finds the background copy, clears the modal copy's drop attribute and stamps the background. The modal copy should keep the marker.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: frame reflection resolves the layer outside the hover scope
- confidence: sure

## Pointer admission runs full grid packing on compact grids
- where: src/dnd/DragEngine/accept/check.ts:481 (admitsTarget)
- scenario: Drag between cells of a grid with compact: 'up' and explicitly positioned tiles. Each distinct cell plan calls gridStrategy.canAccept. Its compact-cell path runs resolveTiling, whose reservation passes sort the explicit tiles and whose displacing mode also searches and splices the sorted array per anchored tile. A sequence of new cell plans therefore exceeds the required O(items) admission bound. Cache reuse only helps while the cell plan repeats.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts, src/layout/grid/admission.ts
- size: design
- cause: hover admission uses the layout packer
- confidence: sure

## A count-only drop limit builds the entire recursive layout projection
- where: src/dnd/DragEngine/accept/check.ts:446 (admitsTarget)
- scenario: Set accepts.max on a destination containing nested strip groups with limits, and drag across distinct insertion seams. Even with no acceptance policy that reads sizes, the cap asks for prospective().length, which builds every layout item, including recursively deriving size limits from descendants. With only a handful of direct children the work can still scale with the entire nested tree for each new seam. Counting eligible direct children can answer the same cap without computing measurements, collapse extents or descendant limits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child count depends on full layout items
- confidence: sure

## Direct collapse probes can accumulate verdicts throughout a drag
- where: src/dnd/DragEngine/accept/verdicts.ts:69 (answer)
- scenario: Keep a drag active outside any drop target while a mounted layout replaces empty child containers over time. A collapse policy that asks drag.accepts for each child records an answer under each new ID, including IDs with no drop registration. A direct answer calls settle while its own ID is still in asking, so trim exits. The outside-pointer path never runs the outer admission settle that would trim the map, and removing a node with no drop registration never calls forget. The active drag retains obsolete answers and their dependencies as layouts come and go.
- evidence: read
- severity: low
- fix:
- size: function
- cause: direct probes never reach an outermost trim
- confidence: likely

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
src/dnd/DragEngine/accept/planned.ts
src/dnd/DragEngine/accept/site.ts
src/dnd/DragEngine/accept/trial.ts
src/dnd/DragEngine/accept/verdicts.ts
src/dnd/DragEngine/branch.ts
src/dnd/DragEngine/commit/apply.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/plan.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 5 findings, files read: 15 -->
