## A headless layout registered under a built-in ID can inherit the built-in's drag semantics
- where: src/dnd/DragEngine/tree.ts:44 (suppliedDrawingStrategy)
- scenario: Supply a headless strategy with a layout that places all children side by side under the ID stack through DragEngineOptions.getStrategy. With no mounted host or layout note, a stack drop onto one of those children is treated as a move into the existing parent. The lookup discards the custom layout because it has none of the listed optional hooks, then recognizes the fallback built-in stack. The same registered strategy is used for admission by dropStrategyAt, so admission and structural planning disagree about which strategy owns the parent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: strategy role inferred from optional hooks
- confidence: likely

## An order callback can mutate the proposal reused for the live drop
- where: src/dnd/controlledOrder.ts:164 (prepareControlled)
- scenario: Drag from a parent with a host-state order callback into one with a storeOrderCommit callback. The destination callback moves the pane and calls setChildOrder with nextChildIds.reverse(), using the mutable array it is given. On release, commitOrder first tries the store callback and then calls it live through the same prepared closure. The reverse in the trial survives on the closure's destinationOrder array, so the live reverse restores the original order. The drop can commit a different order from the accepted preview. Each invocation needs a fresh proposal.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: mutable callback arguments reused across trial and commit
- confidence: sure

## A controlled source receives an outdated child order after the destination commits
- where: src/dnd/controlledOrder.ts:155 (prepareControlled)
- scenario: Drag from a host-controlled source holding a, b, c into a store-controlled destination. The destination owner moves a and applies its transfer rule to take b along too. When admission accepts that resulting tree, the source callback receives the bare trial's order [b, c] even though the source now holds only [c]. The same callback's change.toOrder already describes the committed destination containing b. A host applying both callback arguments can put b back or render it on both sides.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: source order captured before store-backed destination callback
- confidence: sure

## Distant frozen cells turn empty space into a sticky gutter
- where: src/dnd/paneLayer.ts:58 (stickyGutterAt)
- scenario: In a scrollable four-column grid, freeze only the cells in columns 1 and 4 of the top row with sticky: 'y'. Leave the central columns empty at the cursor's current scrolled row. Hover in the middle of that empty area, within the frozen cells' screen y range. The first frozen cell supplies before and the fourth supplies after regardless of the width between them. The cell-drop path then maps the pointer back to the old y position of the first frozen cell and can drop into the top row. Only the actual gutter between neighboring frozen cells should move the probe with a frozen cell.
- evidence: read
- severity: medium
- fix: src/dnd/paneLayer.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: frozen gutter inferred from unbounded separation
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
src/dnd/paneLayer.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 4 findings, files read: 19 -->
