## A headless split can leave floating metadata on a pane docked into a new stack
- where: src/dnd/DragEngine/tree.ts:139 (splitDockingFrom)
- scenario: Lay out a headless strip with `runStrategyForContainer`, configure its `drop.wrap` to use the built-in stack with `tear: 'float'`, and use the engine without a strategy lookup to split a desktop float onto a strip child. The synthetic wrapper borrows the strip's lifecycle machine and ID. With no explicit wrapper strategy, `effectiveStack` looks up the recorded headless strip through that machine and misses the wrapper's stack. The split creates the tab but skips dock preparation and retains the original desktop placement and float size record. The wrapped arrival should release them, as it does when a lookup explicitly supplies the stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: synthetic wrapper reuses the parent's strategy identity
- confidence: sure

## Flow insertion infers a vertical axis when a full-width heading precedes a wrapping row
- where: src/dnd/insertionIndex.ts:94 (axisFromRects)
- scenario: Render a flow container with ordinary inline-block cards and a full-width first child. The heading occupies the first line and the next two cards are side by side on the second line. The flow fallback in useDropIntentTarget passes all three rectangles, but axisFromRects examines only the heading and the first card. Their horizontal overlap makes it return y. Moving left to right across the cards then leaves the midpoint insertion index unchanged, even though the measured second row has a horizontal seam the pointer crossed.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: axis inference ignores subsequent siblings
- confidence: likely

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

<!-- done: 2 findings, files read: 18 -->
