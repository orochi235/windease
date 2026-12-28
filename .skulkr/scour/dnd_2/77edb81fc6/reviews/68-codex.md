## A store-controlled reorder reports the requested seam after the controller moves the pane elsewhere
- where: src/dnd/DragEngine/landing.ts:35 (landingPreviewFor)
- scenario: Use the store-writing reverse-order callback from `DragController.controlled-order.test.ts`. Drag C in the unpinned row [A, B, C] to seam 0. The accepted trial and release both produce [B, A, C], but the hover still reports seam 0 and supplies no settled order. The public hover should report seam 2 and the reordered siblings, matching the trial.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unpinned local fast path ignores store-writing order controls
- confidence: sure

## A preview can make a nested drop target unclaimable by moving it entirely past a clip
- where: src/dnd/DragEngine/targets.ts:217 (hitTargetAt)
- scenario: In a scrollable strip, hover over a nested container whose resting slot is just inside the viewport. Let an insertion preview push that entire container past the viewport edge. The parent's `childPoints` still maps the resting pointer into the displaced child's frame, but the DOM adapter returns null for its fully clipped bounds. The hit test skips it before the preview-aware clipping check, so the parent can claim the next sample even though the pointer and base layout stayed fixed.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: design
- cause: fully clipped geometry is discarded before compensating for the preview
- confidence: sure

## A stack drop can strip floating coordinates even when the stack cannot take the pane as a tab
- where: src/dnd/DragEngine/tree.ts:134 (dockingFromFor)
- scenario: Drag a normal desktop window with stored x/y into a tear-enabled `desktopStrategy(stackStrategy)` whose inner stack holds icons. Aim a stack intent at an icon it already shows. The normal window still belongs to the outer desktop layer after arrival because it has no icon flag, yet the stack path docks it and clears x/y. An insert into the same target checks whether the cleaned pane would enter the tab layer and preserves the coordinates when it would not.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stacking skips the prospective tab filter
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts
<!-- done: 3 findings, files read: 18 -->
