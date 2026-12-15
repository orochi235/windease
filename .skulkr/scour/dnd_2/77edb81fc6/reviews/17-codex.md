## Insertion-index module reads the DOM from the core
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: A browser host passes an element to the child-rectangle helpers → the core insertion module queries DOM descendants, walks parent elements and reads bounding rectangles. The DOM adapter should perform those reads and feed plain bounds to the core.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM measurement helpers share the pure insertion module
- confidence: sure

## A split can commit before discovering that its extra wrapper ID was taken
- where: src/dnd/structuralDrop.ts:95 (dropSplit)
- scenario: A host uses a custom makeStackId and a synchronous transaction.begin listener registers that ID after the splitDrop transaction starts → the split moves both panes into the new strip, then registering the drop.wrap container fails with a duplicate ID. The drop should fail before moving either pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper ID validation runs before the transaction.begin event
- confidence: sure

## A lock installed on the new split can leave an empty drop wrapper behind
- where: src/dnd/structuralDrop.ts:162 (wrapInPlace)
- scenario: With drop.wrap configured, a host's node.registered listener applies lock.dragOut to each new strip. The initial split fills that strip, then the drop registers and shows the extra wrapper before trying to move the source into it → moveNode throws on the strip's dragOut lock, leaving the original drop half applied and an empty visible wrapper. The fill needs to be covered by the same validated structural operation as the split.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: the second fill uses ordinary departure permissions after committing the split
- confidence: sure

## Controlled destinations receive IDs the completed move would remove
- where: src/dnd/controlledOrder.ts:66 (commitControlled)
- scenario: Drag the only tab out of an autoPrune group into its enclosing parent, which has onChildOrderChange. The controlled callback inserts the tab but keeps the emptied group in nextChildIds → the equivalent store move prunes that group, and the callback's order is no longer a permutation if the host applies the move and then the proposed order.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: controlled order projects insertion without projecting departure
- confidence: sure

## Midpoint insertion accepts rectangle bounds for the wrong axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A typed host with vertical child bounds switches its axis argument to x while leaving its measurement adapter unchanged → the call still typechecks, but left and right are undefined, every midpoint comparison fails and every drop appends. The argument types should catch the mismatched pair.
- evidence: read
- severity: low
- fix: src/dnd/dropIntent.ts
- size: design
- cause: bounds and axis are typed independently
- confidence: sure

## An inherited handoff overrides a newer target's own split intent
- where: src/dnd/DragEngine/targets.ts:80 (hitTargetAt)
- scenario: A nested stack's built-in registration cedes its body, and a newer registration for the same ID supplies a getDropIntent that returns a split there. If the enclosing target also returns a split, hitTargetAt runs the inherited cedes callback and selects the enclosing split before reading the effective inner resolver → the older layer's view of the drop replaces the stack's own split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handoff uses the old layer's decision about whether the inner target splits
- confidence: sure

## Docking from a controlled floating parent silently loses the docking changes
- where: src/dnd/controlledOrder.ts:48 (commitControlled)
- scenario: Tear a tab into a desktop, control the desktop's child order, then drop the floating tab into an uncontrolled tear-enabled stack's tab band. The hover accepts using the projected dock cleanup, but the order callback only describes a move and optional cell clear → a host applying that proposal by moving the tab leaves its floating placement and temporary preferred size in place.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/commit/drop.ts
- size: design
- cause: only destination order control is checked before handing off an insert that requires docking metadata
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
