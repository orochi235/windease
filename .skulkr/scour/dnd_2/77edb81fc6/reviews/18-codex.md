## The core insertion module queries and measures DOM elements
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer, childRectsForContainer)
- scenario: The insertion module exports child discovery and measurement alongside the arithmetic helper. Calling discovery or measurement requires an Element and invokes querySelectorAll, getAttribute, parentElement and getBoundingClientRect from a core file. The repository requires those reads to live in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM harvesting lives beside the pure insertion helper
- confidence: sure

## A lock installed on the new strip can leave a split drop half committed
- where: src/dnd/structuralDrop.ts:115 (dropSplit, wrapInPlace)
- scenario: Configure drop.wrap for a one-tab stack. A node.registered listener applies lock.dragOut to the new strip, using the same creation-time lock pattern exercised by structuralDrop.test.ts. splitInto force-fills the strip, then wrapInPlace registers and shows the stack. Its final move checks the strip's dragOut lock and throws. The caught error leaves a split holding both original panes and an empty stack.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/store/options.ts
- size: design
- cause: an unvalidated second structural mutation follows the split
- confidence: sure

## A wrapper-id collision introduced at transaction start leaves the split committed
- where: src/dnd/structuralDrop.ts:96 (dropSplit)
- scenario: Use makeStackId to choose the new wrapper's ID and a transaction.begin listener to reserve that ID by registering another node. The preflight finds the ID unused before the event. splitInto then succeeds and wrapper registration throws on the duplicate, leaving the panes split without the requested wrapper.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: wrapper ID is checked before synchronous transaction.begin listeners
- confidence: sure

## A split-docked stack keeps the tab's temporary floating size
- where: src/dnd/structuralDrop.ts:144 (wrapInPlace)
- scenario: Float a tab whose preferred height was 80 at a temporary height of 240, then split it into a tear-enabled stack wrapper on a vertical strip. The wrapper copies the pane's 240px preferred height before the final move applies dock metadata and restores 80px on the tab. The outer strip sizes the wrapper at the former floating height even after docking restored the tab's original preference.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout-node-adapter.ts
- size: function
- cause: wrapper hints are captured before dock size restoration
- confidence: sure

## A controlled ancestor receives an order containing the group the drop would prune
- where: src/dnd/controlledOrder.ts:66 (commitControlled)
- scenario: A controlled row contains an autoPrune stack S and a pane B. Drag S's only tab A into the row after B. A normal move removes the now-empty S and ends with [B, A], which is also the list the accept check projects. The controlled callback gets [S, B, A], so persisting the proposed order as documented retains an entry for the empty group.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: controlled order projection omits automatic departure cleanup
- confidence: sure

## The midpoint helper accepts bounds for the wrong axis and silently appends
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A host reuses its horizontal bounds array [{ left: 0, right: 100 }] while the configured axis switches to y. The call typechecks, but the helper averages undefined top and bottom fields. A cursor before the first child returns 1 instead of 0 because no midpoint comparison can succeed. The parameter types can require compatible bounds and axis together.
- evidence: read
- severity: low
- fix: src/dnd/dropIntent.ts
- size: design
- cause: the axis and bounds shape are independent in the signature
- confidence: sure

## A stack can cede a point where its replacement resolver asks to split
- where: src/dnd/DragEngine/targets.ts:81 (hitTargetAt, mergedTarget)
- scenario: A nested stack's built-in registration cedes over its body because its own resolver answers insert. A second registration on that stack supplies getDropIntent returning a split onto the shown tab. If the outer row can split the stack at the same point, hitTargetAt calls the inherited cedes callback before consulting the effective inner resolver, so the gesture splits the outer row's slot. The stack's split should claim its own body at that point.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: inherited handoff callback consults a replaced intent resolver
- confidence: sure

## An intent target can fall through to the legacy insertion callback
- where: src/dnd/DragEngine/targets.ts:123 (candidateFor)
- scenario: A useDropTarget registration keeps its legacy getInsertionIndex returning 0 and adds getDropIntent that returns a split over a pane and undefined in a bare area. In the bare area the engine inserts first. The documented intent resolver precedence says getInsertionIndex is honored when no intent function is registered, so an undefined answer there should use the ordinary append.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: resolver return value controls fallback instead of resolver presence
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
