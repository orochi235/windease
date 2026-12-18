## A split into a tear-enabled wrapper copies the temporary float size when the destination uses flow rendering
- where: src/dnd/DragEngine/tree.ts:185 (splitDockingFrom)
- scenario: Use floatNode to tear a tab with a preferred size of 130×110 into a 300×200 floating window. Then use a host drop resolver to split it onto a child of a flow-rendered destination whose drop.wrap creates a stack with tear: 'float'. The prospective wrapper inherits render: 'flow' from the destination, so effectiveStack misses the stack and dropSplit copies the temporary 300×200 hint to the wrapper. Even when the store's generic cleanup restores the inner tab to 130×110, the wrapper keeps the temporary size.
- evidence: read
- severity: medium
- size: function
- cause: prospective wrapper inherits destination rendering hints
- confidence: sure

## A controlled insert drops a fixed cell assigned by the destination's land hook
- where: src/dnd/controlledOrder.ts:89 (commitControlled)
- scenario: Use an ordinary insert seam to move a pane into a controlled grid whose land hook assigns the arrival a fixed cell. The accepted trial checks and settles that cell, but the proposal omits it because the gesture was an insert. The host gets the order alone and cannot apply the accepted placement from the proposal.
- evidence: read
- severity: medium
- size: function
- cause: cell metadata keyed to gesture kind instead of the trial's placement change
- confidence: sure

## The landing seam keeps counting a pane the accepted drop hides
- where: src/dnd/DragEngine/landing.ts:40 (landingPreviewFor)
- scenario: Drop X at seam 1 between visible A and B. A destination land hook hides A after X arrives and leaves childOrder as [A, X, B]. The accepted trial puts X at visible seam 0 before B. Landing reports seam 1 because childOrder matched the requested index, and its recount would also use pre-drop visibility for A.
- evidence: read
- severity: medium
- size: function
- cause: settled seam uses pre-drop visibility
- confidence: sure

## A registered target inside a zoom-withheld strip pane can still receive drops
- where: src/dnd/DragEngine/tree.ts:48 (branchShown)
- scenario: A headless host registers geometry for two container panes of a strip, then changes the strip's zoom to the first pane while its second target registration still supplies its last bounds. Both node lifecycles remain visible. A drag over the second pane's stale bounds can land inside it even though strip's shownChildren excludes that pane.
- evidence: read
- severity: medium
- size: function
- cause: branch visibility checks strategy withholding only for stacks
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

<!-- done: 4 findings, files read: 18 -->
