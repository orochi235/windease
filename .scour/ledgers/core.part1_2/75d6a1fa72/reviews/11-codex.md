## A declined controlled resize accumulates every distinct pointer proposal
- where: src/drag-log.ts:330 (chain)
- scenario: A controlled panel keeps its current width while its owner delays updating placement during a long seam drag. As the pointer supplies distinct fractional widths, none is pruned because the stored value stays at the original width. Each move scans and copies the growing offer list, so memory and move time grow with the number of pointer samples during the gesture. A delayed owner should have bounded tracking.
- evidence: read
- severity: medium
- size: design
- cause: history is deduplicated by value with no bound on distinct unresolved offers
- confidence: sure

## A resize lock prevents Escape from undoing a desktop window move
- where: src/drag-log.ts:597 (restoreDrag)
- scenario: Move a desktop window by its title band, take `lock.resize` on the window while the move is in progress, then cancel. The move wrote only placement x and y, but the log marks that write as non-hold and refuses to restore any nonempty patch under the resize lock. The window keeps the moved position even though the resize lock permits position-only writes.
- evidence: read
- severity: medium
- size: line
- cause: cancellation checks for any changed placement key instead of resize keys
- confidence: sure

## Promoting a survivor projects a fixed width that unsplit removes
- where: src/drop-departure.ts:148 (projectPromotion)
- scenario: Split a turned pane in a mixed horizontal strip where the wrapper needs a temporary pixel width to keep the pane's rotated footprint. Then remove the new sibling so the wrapper auto-unsplits. The departure projection copies the temporary width onto the survivor, so focus succession can evaluate a wider fixed slot than the one actually committed. The live unsplit strips that recorded width in `captureSlot` and lets the turned survivor request its own extent.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts, src/store/replace-slot.ts
- size: function
- cause: projected slot inheritance omits the temporary split-size cleanup
- confidence: sure

## A failed controlled resize leaves its placement handoff registered
- where: src/drag-log.ts:170 (handOff)
- scenario: A mounted controlled panel's placement callback throws during a pointer resize, for example because the host rejects the proposed size. The handoff has already installed store listeners and recorded the step as its owner. The failed dispatch never merges that step into the gesture log, so gesture teardown cannot release the handoff. The listeners and failed offer remain live until the control is removed or a subsequent handoff replaces and releases them.
- evidence: read
- severity: medium
- fix: src/drag-log.ts, src/container-host/placement.ts
- size: function
- cause: handoff registration survives a throwing placement callback
- confidence: sure

## A boxless drop target can be hit outside its clipping ancestor
- where: src/element-frame.ts:294 (holdingAncestors)
- scenario: A drop target has `display: contents; position: absolute` inside a static `overflow: hidden` wrapper. Its ordinary flow children extend beyond the wrapper. The browser ignores the target's position because it has no box. The drag controller measures its contents, but the ancestor walk uses the boxless target's absolute position to skip the wrapper's overflow clip, so it can offer a drop over the clipped portion.
- evidence: read
- severity: medium
- size: line
- cause: containing-block traversal starts from a position on an element without a box
- confidence: sure

## Files read

src/drag-log.ts
src/drop-departure.ts
src/element-frame.ts
src/errors.ts
src/events.ts
<!-- done: 5 findings, files read: 5 -->
