## Docking can delete caller-owned sizeRecord metadata that has no written preferred size
- where: src/layout/float-size-record.ts:25 (isFloatSizeRecord)
- scenario: A caller stores `sizeRecord: { prior: 'manual', priorPlacementSize: { w: 80 } }` as metadata, then floats a tab with an explicit size and docks it again. The guard accepts it as a fixed-size-only record despite the incompatible `prior` field. Floating overwrites the public key and docking deletes it and can restore the caller's metadata as the pane's actual fixed width. The existing value should survive under the documented fallback to the private key.
- evidence: read
- severity: medium
- size: line
- cause: fixed-size record guard ignores prior without wrote
- confidence: sure

## A resize-locked float can shrink when its filled tile is removed
- where: src/layout/floating.ts:525 (detach)
- scenario: Use `snap: 'fill'` with a 100×80 float and a 200×150 tile. Fill the tile with the float, then set the float's resize lock and move or unregister the tile. The float drops to 100×80 even though its lock was active at 200×150. A drag out of that same tile preserves 200×150 through `detachedSize`.
- evidence: read
- severity: medium
- size: function
- cause: departure clears fill without preserving the locked size
- confidence: sure

## Removing a sticky anchor sends its float back to the unscrolled position
- where: src/layout/floating.ts:545 (detach)
- scenario: Snap a float to the top-left corner of a grid's sticky header with `snapToPanes` enabled and inset 0. Scroll down 200px, then remove the header while other rows keep the current scroll offset in range. The float is visible at layout y=200 immediately before removal. Departure recomputes y from the header's resting rect at y=0, clears the anchor and its sticky inset, and sends the float out of view. It should stay at the position where it last appeared snapped.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts
- size: function
- cause: departure uses resting geometry for a displayed anchor
- confidence: sure

## A float hook that clears a fixed size loses the size on docking
- where: src/layout/float-size-record.ts:93 (claimStrategySize)
- scenario: Float a pane with `placement.size: { w: 80 }` into a custom float strategy whose hook declares `size` in its keys and returns `{ size: undefined }` to draw using preferred size. Omit the explicit tear size. The placement patch deletes the 80px width and the newly computed record is discarded. Docking cannot restore the pane's original fixed width.
- evidence: read
- severity: medium
- size: line
- cause: explicit deletion is mistaken for no size write
- confidence: sure

## Warped strip resize trials can select a different page from the actual drag
- where: src/layout/forward.ts:294 (forwardInner)
- scenario: Wrap a flowed page inside floating, then apply Warp with a tilt that splits seams. Use a strip-derived inner strategy whose layout puts two panes per page while the layout pointer is over a region, and otherwise fits three. On page two, the visible seam belongs to the two-pane grouping. The real dispatch passes `layoutPointer` into the page's item selection. The trial proposal loses the layout pointer as it crosses floating and can select the three-pane grouping, where that seam is missing or has different neighbors. The Warp correction then uses a different row from the resize it is correcting.
- evidence: read
- severity: low
- fix: src/layout/geometry-hooks.ts
- size: function
- cause: forwarded proposal context drops layout inputs used to filter items
- confidence: likely

## Files read
src/layout/empty-rect.ts
src/layout/float-size-record.ts
src/layout/floating.ts
src/layout/forward.ts
src/layout/frame-fields.ts
src/layout/geometry-hooks.ts

<!-- done: 5 findings, files read: 6 -->
