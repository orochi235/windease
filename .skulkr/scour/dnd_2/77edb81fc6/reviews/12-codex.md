## The core insertion-index module reads DOM elements
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: A headless consumer can compute insertion indexes from plain bounds, but the same core module also traverses live child elements, reads data attributes, and measures client rectangles. The repository requires those reads to live in a DOM adapter.
- evidence: read
- severity: low
- fix: src/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/dnd/insertionIndex-dom.ts
- size: design
- cause: DOM harvesting lives in the arithmetic module
- confidence: sure

## The insertion-index API accepts bounds for the wrong axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A typed consumer passes [{ left: 0, right: 100 }] and cursor 10 with axis 'y', as can happen when it switches the axis of a pane strip independently from its measurement code. The function reads missing top and bottom fields and returns 1 as if the cursor passed the only child. The parameter types should reject that combination.
- evidence: read
- severity: low
- fix: src/dnd/dropIntent.ts
- size: design
- cause: bounds type is independent of axis
- confidence: sure

## An overridden stack target can still hand the hover to its ancestor
- where: src/dnd/DragEngine/targets.ts:19 (mergedTarget)
- scenario: Register a stack body that cedes to an ancestor configured for split drops, then layer a custom insertion resolver over the stack's registration. At a point where the ancestor offers a split, the inherited cedes callback still hands over the hover, so the replacement insertion resolver never answers. The handoff belongs with the resolver it was installed for.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: line
- cause: replacing the landing resolver preserves its old handoff callback
- confidence: sure

## A pin-adjusted preview counts children that the host has not drawn yet
- where: src/dnd/seamIndex.ts:41 (seamOfOrderIndex)
- scenario: A destination starts with pinned P followed by A. Hide P with a lifecycle dwell, so the host still draws P, and drag X over the seam before P. The requested order index is 0 and the pin moves the landing to index 1. The conversion back skips truth-hidden P and publishes seam 0, drawing the preview before P even though the commit puts X after it. The preview's seam should count the same published children as the forward conversion.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: reverse seam translation reads truth visibility for published geometry
- confidence: sure

## A lock on a newly split group can leave an empty drop wrapper
- where: src/dnd/structuralDrop.ts:113 (wrapInPlace)
- scenario: A host uses the node.registered lock pattern in structuralDrop.test.ts to arrange-lock new containers, including the newly created split strip. splitInto fills that strip using its internal reorder bypass. drop.wrap then registers and shows a wrapper for the source, and reorderInParent throws on the strip's arrange lock. The caught failure leaves both the completed split and a visible empty wrapper. The composite should finish construction or refuse before changing the tree.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: wrapper construction runs as a second fallible operation after the split
- confidence: sure

## Hold-to-drag guards bind to the wrong window inside an iframe
- where: src/dnd/touchHold-dom.ts:21 (retainTouchMoveGuard)
- scenario: Mount a touchScroll 'hold' drag source into a same-origin iframe from its parent application, like the iframe setup in pointerDrag.test.ts. The press tracker uses the element's owner window, but the non-passive touchmove listener is retained on the parent window. Holding can start the drag, yet moving the finger in the iframe still lets the browser scroll and cancel it. Claims also need to be scoped to the event window because touch identifiers can be reused across documents.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: design
- cause: listener and touch claims are global instead of per owner window
- confidence: sure

## Docking through a tab seam can dissolve the receiving stack
- where: src/dnd/DragEngine/tree.ts:45 (dockingFromFor)
- scenario: Use the setup in DragEngine.tear.test.ts where an auto-unsplitting tear stack contains only an auto-pruning desktop tab, and that desktop holds one window. Drop the window on the stack's insertion seam instead of onto its tab. The seam path selects docking and accepts the drop without checking whether the stack survives. Moving the window out prunes the desktop tab, which triggers unsplit and lifts the just-docked window into the stack's outer parent while the docking path still clears its floating placement. The seam should refuse this outcome just as stacking onto the tab does.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: destination survival is checked only for a stack intent
- confidence: sure

## Controlled order callbacks lose a dock's placement and size changes
- where: src/dnd/controlledOrder.ts:23 (ChildOrderCommit)
- scenario: Tear a tab out of a stack so floating placement and a saved size are set, then drop it back onto a tab seam with onChildOrderChange registered on either parent. Hover acceptance projects cleared floating placement and restored size. The controlled commit gives the host only a new order and the generic clearsCell flag. Applying the documented order callback leaves the tab's floating keys and replacement size in place, unlike the corresponding uncontrolled dock.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/dnd/DragEngine/accept/check.ts, README.md
- size: design
- cause: the controlled change payload represents only order and grid-cell cleanup
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/insertionIndex.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 8 findings, files read: 14 -->
