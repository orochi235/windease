## Mixed order controls can give the host a different transfer from the one admission approved
- where: src/dnd/controlledOrder.ts:164 (prepareControlled)
- scenario: A source registers a storeOrderCommit that moves the pane into the destination and puts it last, while the destination registers an ordinary host callback. Drop at the first seam. The store-backed source callback runs first and admission sees the last slot. The destination callback then receives the bare trial's first-slot order and can move the pane back there when it applies the proposal. Conversely, a store-backed destination that sends the pane to a third, uncontrolled container leaves an ordinary source callback with the bare trial's original destination and order.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: function
- cause: mixed callbacks retain the bare trial's arguments after a store-backed transfer
- confidence: sure

## Separated sticky headers turn a whole empty grid column into a frozen gutter
- where: src/dnd/paneLayer.ts:59 (stickyGutterAt)
- scenario: In a scrollable three-column grid with sticky-y headings in columns 0 and 2, leave column 1 empty and scroll down a few rows. Aim a cell drop in column 1 between those headings. No pane covers the point, but the two headings satisfy before and after across the full intervening column. cellProbePoint then uses the first heading's resting position and sends the cell probe back to the heading row instead of the scrolled row.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: the gutter test never checks the distance between neighboring pane edges
- confidence: sure

## Hand-set split previews can dock a floating pane into a custom non-stack layout
- where: src/dnd/DragEngine/tree.ts:166 (prospectiveStack)
- scenario: Use runStrategyForContainer with its documented registry argument to preview a split whose drop.wrap names 'stack' and carries tear: 'float'. In that registry, let 'stack' name a custom layout with only layout(), while the source is a desktop window. The registry supplies the custom layout when the preview draws the new wrapper, but suppliedDrawingStrategy filters it out when deciding how the pane lands. The built-in stack then answers the docking question, so the trial strips the pane's float metadata even though the registry's wrapper has no stack arrangement. With the same registry mounted on the destination, strategyNamed uses the custom strategy directly and the drop does not take that docking path.
- evidence: read
- severity: low
- fix: src/dnd/hand-preview.ts
- size: design
- cause: an authoritative drawing registry is passed through an admission-only lookup heuristic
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

<!-- done: 3 findings, files read: 19 -->
