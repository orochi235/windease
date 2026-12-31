## Admission omits a new sibling when the destination has a child filter
- where: src/dnd/DragEngine/accept/check.ts:90 (countsChild)
- scenario: A destination uses a host filter that includes panels. Its landing hook adds a visible companion panel when a pane is dropped. The companion has no pre-drop slot, so filterRecord returns undefined and both accepts.max and canAccept omit it. A destination capped at one admits a drop that leaves it with two included panels.
- evidence: read
- severity: medium
- fix: src/child-slot-projection.ts
- size: function
- cause: missing filter fallback for new children without an incumbent
- confidence: sure

## Hiding an incumbent during landing can make an equal-count replacement fail accepts.max
- where: src/dnd/DragEngine/accept/check.ts:160 (rowsBefore)
- scenario: A destination has one visible placeholder, has been set to accepts.max of zero, and uses an includeChild filter that includes visible panes. The landing hook hides the placeholder when the dragged panel arrives. The pre-drop count passes the placeholder's live, now-hidden lifecycle to the filter and counts zero. The final count of one is treated as growth, although the documented cap allows the destination to stay at its previous count of one.
- evidence: read
- severity: medium
- fix: src/store/view.ts
- size: function
- cause: pre-drop filter sees post-drop machine state
- confidence: sure

## Release admission counts from before the release resolver changes the destination
- where: src/dnd/DragEngine/commit/apply.ts:63 (applyDrop)
- scenario: A destination already holds one visible pane and has accepts.max of zero. A drop can replace that pane without growing the destination. During the final release resolution, an insertion callback hides the incumbent and returns the same seam. The plan sees an empty destination, but countBefore replays the journal from before the callback and sees one visible pane. The drop commits an arrival into the empty destination even though that arrival grows it from zero to one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: admission savepoint precedes plan preparation
- confidence: sure

## Edge scrolling can jump to a different view of the same target after the pointer leaves
- where: src/dnd/DragEngine/engine.ts:646 (autoScroll)
- scenario: Two layered registrations show the same container at different locations and have separate scroll wrappers. Start edge scrolling in the top registration, drag just outside its edge, then hide or unregister that layer. There is no hit, but the retained target ID resolves to the other registration, and the overshoot step scrolls its wrapper at the maximum rate even though the pointer has never entered that view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overshoot follows the target ID after its scroll registration changes
- confidence: sure

## A same-parent grid drop can move a pane after it acquires lock.move
- where: src/dnd/DragEngine/commit/apply.ts:277 (write)
- scenario: During final release, a headless host's naturalSizeOf callback locks the source after the release resolver has run and the drop site has been checked. A same-grid cell drop still patches the source's cell, because patchPlacement does not enforce lock.move and the final liveness check only verifies the source's identity. An ordinary reorder through moveNode checks the new lock and refuses.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/drop.ts
- size: line
- cause: placement-only move relies on a lock check before host measurements
- confidence: sure

## Tear sizing reuses the old body after changing between stack strategies that share a layout method
- where: src/dnd/DragEngine/commit/tear.ts:137 (tearSizeReader)
- scenario: A headless host registers two instances of a stack strategy class with different fixed header heights. The instances share their prototype layout method. With stack bounds registered and no drawn placements supplied, switch the source stack's strategy during a tear drag. The viewport, options, and items stay equal, so the reader keeps the old tab body height and floats the pane at the wrong size.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cache keys the shared method without its strategy receiver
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

<!-- done: 6 findings, files read: 15 -->
