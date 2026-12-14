## The core insertion-index module reads DOM geometry
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer, childRectsForContainer)
- scenario: The React preset measures drop children through this core file, which queries descendants, reads attributes and parent elements, and calls getBoundingClientRect. The repository requires those reads to live in React or a *-dom.ts adapter.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/index.ts, src/react/presets.dropIntent.test.tsx
- size: function
- cause: DOM harvesting colocated with the pure midpoint calculation
- confidence: sure

## Midpoint insertion accepts bounds for the wrong axis and silently appends
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A custom host can pass [{ left: 0, right: 100 }] with axis 'y', or mix horizontal and vertical bounds in one array. Both calls typecheck. The midpoint calculation reads absent fields and compares against NaN, so it silently skips those children. The signature should reject an array whose bounds do not match the axis.
- evidence: read
- severity: low
- size: design
- cause: the bounds union is independent of the axis parameter
- confidence: sure

## Drop seams can commit on the wrong side of a pane during throttled publication
- where: src/dnd/DragEngine/tree.ts:117 (orderIndexFor)
- scenario: In a store with notifyMs, the drawn and published order is [A, B, C]. A host calls setChildOrder to swap A and B just before a drop, while the new order is still pending publication. A drop immediately before drawn B supplies seam 1. orderIndexFor returns 1 against the published order, but moveNode inserts at index 1 in truth [B, A, C]. The source lands after B, even though B was the seam's anchor.
- evidence: read
- severity: medium
- fix: src/dnd/seamIndex.ts, src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: a positional index in published order is used directly in truth order
- confidence: sure

## Replacing a stack's seam resolver also removes its body handoff
- where: src/dnd/DragEngine/targets.ts:19 (mergedTarget)
- scenario: A stack nested in a splitting strip registers its normal body cedes callback. A later registration supplies a custom getInsertionIndex to change the stack's tab order. It omits cedes, but the merger deletes the earlier callback anyway. A drop over the stack body now stays in the stack even where the enclosing strip resolves a split. The registration contract replaces the two seam resolvers together and inherits an omitted handoff callback.
- evidence: read
- severity: medium
- size: line
- cause: the position-resolver override also clears the independent cedes callback
- confidence: sure

## Wrapped split drops lose content sizing on the pane the outer strip measures
- where: src/dnd/structuralDrop.ts:86 (wrapInPlace)
- scenario: Split-drop a content-sized pane with hints.sizing.h = 'content' onto a horizontal row, with drop.wrap creating a stack. The new vertical strip sizes the new stack rather than the pane. The wrapper copies several sizing hints but drops sizing, so React never measures the wrapper's natural height and the strip gives it an ordinary share. The content-sizing request needs to reach the node that occupies the strip slot.
- evidence: read
- severity: medium
- size: line
- cause: wrapper hints omit the sizing field
- confidence: likely

## A synchronous lock update can leave a split drop with an empty wrapper
- where: src/dnd/structuralDrop.ts:70 (dropSplit)
- scenario: A host listens to node.moved and sets lock.move on a pane as soon as it reaches a split group. This field update is permitted during move notifications. With drop.wrap enabled, splitInto first moves the pane into the new strip. wrapInPlace then registers and shows a wrapper, but its moveNode throws on the pane's new lock. The catch leaves the split and the empty wrapper in the store. The gesture should complete the requested topology or leave the original tree intact.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: the drop performs a second guarded move after mutating the tree and notifying observers
- confidence: sure

## Flow drop axis mistakes cross-axis alignment for the direction children run
- where: src/dnd/insertionIndex.ts:70 (axisFromRects)
- scenario: A horizontal CSS flex row centers its children vertically. A 40×20 pane starts at (0, 90) beside a 40×200 pane at (40, 0). The larger change in top-left y makes axisFromRects choose 'y', even though the panes share a row and have the same y midpoint. A drag along the row can no longer select different insertion seams by moving left or right.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: axis inference compares top-left offsets without accounting for child extents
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

<!-- done: 7 findings, files read: 14 -->
