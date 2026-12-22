## Admission skips the wrapper's original strategy state when an insert dissolves its destination
- where: src/dnd/DragEngine/accept/check.ts:292 (admitsTarget)
- scenario: Drag the sole tab out of an auto-pruning inner group into its auto-unsplitting parent, whose custom strategy uses persisted state to decide capacity. Removing the inner group leaves the arriving tab as the sole child and promotes it out of the destination. Admission falls back to the dissolved destination's original strategy and config but passes undefined for its state. The strategy can accept a move its saved state would refuse, or refuse one it would accept.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/site.ts
- size: function
- cause: incomplete snapshot of the original destination
- confidence: sure

## A drop-target registration can hide the mounted stack's tear dimensions
- where: src/dnd/DragEngine/commit/tear.ts:101 (tearSizeReader)
- scenario: Mount a stack host with drawn placements, then register the stack with a bounds-only headless drop target. Tear a tab whose body is measured by the host. The registration suppresses the mounted placement lookup even though it supplies no placements, so the engine recomputes the size against the drop frame. A clipped hit box can yield a smaller floating pane than the mounted body.
- evidence: read
- severity: medium
- size: line
- cause: registration presence substitutes for available placement measurements
- confidence: sure

## Finding the promoted child's measuring host can rerun a floating layout on every hover
- where: src/dnd/DragEngine/accept/site.ts:33 (promotedMeasurement)
- scenario: Float a two-tab auto-unsplitting group, then clear its preferred size through setHints while retaining its float size record. Drag one tab out with the floating grandparent's viewport available and with no fixed or natural size for the group. Every steady hover calls siteFor before consulting the cached trial. promotedMeasurement calls projectDeparture, which goes through recordedFloatSize and placeFloatSlot to run the grandparent's floating layout when itemSize has no answer. The admission path only uses the projected survivor's ID and its old parent, so this layout work repeats even when nothing affecting it changes.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: measurement identity lookup computes unused promotion geometry
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/outcomes.ts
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

<!-- done: 3 findings, files read: 14 -->
