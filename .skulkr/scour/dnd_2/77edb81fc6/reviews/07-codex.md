## Core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: React's drop target calls this helper on every measured hover → code in the core module queries descendants and reads their attributes, and childRectsForContainer measures their DOM geometry at line 57. These operations belong in the DOM adapter under the repository's headless-core boundary.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts, src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/index.ts, src/react/presets.dropIntent.test.tsx
- size: design
- cause: DOM harvesting lives beside the pure insertion calculation
- confidence: sure

## Horizontal flow docks choose a vertical insertion axis when only one pane remains
- where: src/dnd/insertionIndex.ts:70 (axisFromRects)
- scenario: Give a flow Zone a horizontal CSS flex row and one existing pane, then drag a pane in from another Zone. Aiming directly to the left or right of the existing pane at the same height gives the same insertion index → both points are tested against its vertical midpoint because the one-rect fallback is always y. The documented automatic axis should distinguish the two sides of the row.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: rect-only axis inference has no direction information for one child
- confidence: sure

## Flow insertion reads right-to-left rows in the wrong direction
- where: src/dnd/insertionIndex.ts:29 (insertionIndexByMidpoint)
- scenario: In a CSS flow row under dir="rtl", the first pane spans x=100–200 and the second x=0–100. Drop at x=175, on the leading half of the first pane → the ascending midpoint comparisons skip both panes and append. The source should land before the first pane in child order and appear at the right.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts, src/dnd/dropIntent.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: midpoint comparisons assume physical coordinates increase in child order
- confidence: sure

## An implicit append preview can put a pane past a pinned last sibling
- where: src/dnd/DragEngine/targets.ts:114 (candidateFor)
- scenario: A target's supported custom dropIntent callback returns undefined for its default append behavior. Reorder A in [A, B, P] with P pinned at index 2 → the hover omits an index, so the insert preview appends A after P. The store must keep P at index 2 and commits [B, A, P]. The preview should use the same pinned landing as the commit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/tree.ts
- size: function
- cause: pin correction runs only for explicit seams
- confidence: sure

## Capacity checks admit an extra visible child during a publication delay
- where: src/dnd/acceptsConfig.ts:53 (acceptsConfigAdmits)
- scenario: Set accepts.max to 1 on a target with one hidden child and configure lifecycle publication dwell. Show that child during a drag and drop a visible source into the target before the show publishes → prospectiveCount still excludes the child because prospectiveItems reads published children. The drop commits with two visible children in truth. Rechecking on release should use the occupancy that the write will affect.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/accept/prospective.ts
- size: function
- cause: acceptance counts published lifecycle state before a truth mutation
- confidence: sure

## A controlled grid reorder leaves the dragged child's fixed cell in place
- where: src/dnd/controlledOrder.ts:65 (commitControlled)
- scenario: In a same-parent controlled grid, drag a child with placement.cell onto a normal insertion seam. The onChildOrderChange callback receives only the order and move IDs. The host applies the order through its declared children as documented → setChildOrder preserves the cell, so the pane stays fixed to its old cell. The equivalent uncontrolled insert clears the cell and enters flow.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts, src/dnd/DragEngine/commit/drop.ts, src/react/Container.tsx
- size: design
- cause: the controlled callback represents order but omits placement effects
- confidence: sure

## Split wrapping can leave an empty wrapper when the final move is refused
- where: src/dnd/structuralDrop.ts:70 (dropSplit)
- scenario: Use drop.wrap with a distinct kind for a host-managed wrapper. A synchronous node.registered listener applies lock.accept to containers of that kind, using the store's public setLock API. The split succeeds and wrapInPlace registers, shows, and reorders the new wrapper → its final moveNode throws on the new lock. The catch only traces the failure, leaving the split committed with an empty wrapper. The operation needs to preserve the original tree when wrapping cannot finish.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: design
- cause: the split and wrapper publish mutations before the final move's permission check
- confidence: sure

## A split wrapper can rotate its pane twice
- where: src/dnd/structuralDrop.ts:98 (wrapInPlace)
- scenario: Split-drop a leaf with hints.turn of 15 degrees into a strip with drop.wrap selecting another strip. The split strip renders the wrapper turned 15 degrees and the wrapper strip renders the original pane turned 15 degrees inside it → the nested transforms display 30 degrees, although the pane's intrinsic turn is 15.
- evidence: read
- severity: low
- size: design
- cause: the wrapper copies a rendered transform that its child still carries
- confidence: sure

## The midpoint API accepts bounds that lack the selected axis
- where: src/dnd/insertionIndex.ts:18 (insertionIndexByMidpoint)
- scenario: A headless host passes its retained [{ left: 0, right: 60 }] measurements and selects 'y' when the layout changes direction. The public signature accepts the call → reading missing top and bottom yields NaN and the function always returns the final seam. The types should require bounds for the chosen axis.
- evidence: read
- severity: low
- size: design
- cause: the bounds union and axis parameter are typed independently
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

<!-- done: 9 findings, files read: 14 -->
