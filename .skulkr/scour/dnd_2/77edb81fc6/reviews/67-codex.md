## Same-parent controlled drops can report the wrong landing seam
- where: src/dnd/DragEngine/landing.ts:35 (landingPreviewFor)
- scenario: In an unpinned strip, register a control with storeOrderCommit that uses setChildOrder to keep the dropped pane last. Drag the last pane to the first seam. The early return reports the first seam without reading the trial, even though the controlled trial and release both leave the pane last.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/landing.ts
- size: line
- cause: the same-parent fast path assumes the ordinary reorder is the final write
- confidence: sure

## A preview can make a nested target claim a clipped portion outside its parent
- where: src/dnd/DragEngine/targets.ts:175 (under)
- scenario: A parent is clipped at x=100 and its child spans x=90–120 at rest. A preview moves the child left 30 pixels, so the child is currently drawn at x=60–90. Hover at x=110, where the child should be clipped at rest. The child's mapped point is x=80, which is inside its current bounds, so the early return lets it take the hover even though the pointer is outside the parent.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: a mapped hit can succeed before checking the ancestor at its own point
- confidence: sure

## A displaced target can mask the paint order of other tied targets
- where: src/dnd/DragEngine/targets.ts:238 (hitTargetAt)
- scenario: Two equal-depth targets share the original sample point P. The front one registered second. A third target moved by a preview also hits, at its mapped point Q. At P the browser reports the third target painted above both stationary ones. The engine discards that answer because the third target's hit belongs to Q, but never asks which of the two eligible targets was painted higher at P. If Q yields no eligible paint answer, the back target wins by registration order.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: every paint query includes targets whose hits belong to another point
- confidence: sure

## An insertion onto a floating pane's own tab strip leaves the pane floating
- where: src/dnd/DragEngine/tree.ts:133 (dockingFromFor)
- scenario: In floatingStrategy(stackStrategy) with tear enabled, register a tab-strip drop target that reports an insertion seam. Drop one of that container's floating panes at the seam. The insert branch excludes the current parent from float detection, so the drop only reorders the pane and it stays in the floating layer. A stack intent onto an existing tab in the same container docks the same pane.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts, src/dnd/DragEngine/commit/apply.ts, src/tear/dock.ts
- size: function
- cause: insert docking treats a shared parent as proof the pane is already a tab
- confidence: likely

## A split into a desktop-wrapped stack clears the position of a pane the stack excludes
- where: src/dnd/DragEngine/tree.ts:173 (splitDockingFrom)
- scenario: Split-drop an ordinary desktop window at x=80, y=50 onto a container with drop.wrap configured to create desktopStrategy(stackStrategy) with inner tear enabled. The new desktop routes an ordinary window to its floating layer, but splitDockingFrom sees the inner stack's tear setting and clears the source window's coordinates as if it became a tab. An insert into an existing container with that same strategy checks tab eligibility and preserves the coordinates.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: split docking uses the stack's options without checking its tab filter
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

<!-- done: 5 findings, files read: 18 -->
