## A preview-displaced target can veto a paint-stack result at another target’s point
- where: src/dnd/DragEngine/targets.ts:237 (hitTargetAt)
- scenario: Overlapping equal-depth targets A, B and C are hit during a live preview. A maps the cursor to one point and B and C map it to another. At the first point the browser reports B above A, and at the second it reports A above B and C. The engine discards both answers because each winner belongs to the other point, then falls back to A in registration order. Each paint lookup should consider the targets eligible at that lookup’s point, so an ineligible target cannot mask the paint order there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paint lookup uses the full tie set before filtering by mapped point
- confidence: sure

## Restoring a preview-clipped hit can bypass an independent clip
- where: src/dnd/DragEngine/targets.ts:184 (under)
- scenario: A preview shifts a nested target downward past its registered ancestor’s bottom edge. An intervening CSS overflow box also clips the nested target’s right edge. A pointer can be within the ancestor at its original position and within the nested target’s unclipped frame after mapping, but beyond the overflow box’s right edge. The fallback accepts the hit because the mapped point is beyond the ancestor’s bottom edge, even though undoing the vertical preview displacement should leave the horizontal clip in force.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: ancestor clip recovery discards all clipping on the target
- confidence: sure

## Same-parent landing skips the order produced by a store-backed control
- where: src/dnd/DragEngine/landing.ts:35 (landingPreviewFor)
- scenario: A storeOrderCommit callback keeps a required pane first in an unpinned row. The user drags another pane to seam 0. The accepted trial runs the callback and settles the dragged pane at seam 1, but the same-parent fast path returns seam 0 without reading that trial. The hover should report the seam the control will commit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: same-parent fast path assumes only pins can change the requested order
- confidence: sure

## Split wrapping docks a float even when the wrapper will draw it as a window
- where: src/dnd/DragEngine/tree.ts:173 (splitDockingFrom)
- scenario: A splitting container configures drop.wrap with a registered desktopStrategy(stackStrategy) and tear enabled on the inner stack. A normal floating window from another desktop is split onto one of its panes. The new wrapper recognizes a stack and drops the old float placement and size record, even though the desktop wrapper sends the arriving window to its window layer and never gives it to the stack as a tab. Dock cleanup should depend on whether the wrapped stack actually takes the arrival, as it does for ordinary insert docking.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: split docking checks the inner stack’s options without checking its tab filter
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
