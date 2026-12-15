## Core insertion module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer, childRectsForContainer)
- scenario: The drop binding measures a normal container through this module. It queries descendants, reads attributes and parent elements, and measures their bounding boxes in a core module outside the permitted adapter paths.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: DOM harvesters colocated with core midpoint arithmetic
- confidence: sure

## Midpoint insertion silently accepts bounds from the wrong axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: An adapter with vertical bounds `[{ top: 0, bottom: 100 }]` can pass a horizontal axis and coordinate 20 without a type error. Both horizontal properties are missing, so the comparison is against NaN and the function returns 1. The public type should reject a bounds array that lacks the selected axis.
- evidence: read
- severity: low
- fix:
- size: design
- cause: bounds union independent of axis
- confidence: sure

## A split can commit after its promised wrapper ID becomes unavailable
- where: src/dnd/structuralDrop.ts:71 (dropSplit)
- scenario: Enable `drop.wrap` and supply a deterministic `makeStackId`. A synchronous `transaction.begin` listener for `splitDrop` registers a node with that ID. The duplicate check has already passed, and `splitInto` only validates the strip's ID. It commits the split, then the wrapper registration throws. The dropped pane stays bare in the new strip despite the failed wrapped drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper ID validation precedes the transaction's synchronous begin event
- confidence: sure

## A lock applied during a split leaves the new wrapper empty
- where: src/dnd/structuralDrop.ts:110 (wrapInPlace)
- scenario: With `drop.wrap` enabled, a synchronous `node.moved` listener sets `lock.move` on the dragged pane as soon as it lands in the new strip. Store structural operations permit lock updates during event delivery. The wrapper is registered, shown, and reordered, but the final move checks the new lock and throws. The new strip retains both original panes and the extra empty wrapper.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: the wrapper fill rechecks move permissions after the split and wrapper mutations
- confidence: sure

## Docking into a new stack can leave floating placement on the tab
- where: src/dnd/structuralDrop.ts:25 (dropStack)
- scenario: Tear out a pane that had a fixed placement size, then drop it onto a pane to make a new stack with `tear: 'float'`. The dock cleanup must restore the saved size. A synchronous `transaction.begin` listener for `dockStack` sets `lock.resize` on the source after `prepareDock` validates the cleanup. Stack creation and both moves succeed, then the cleanup throws on the size patch. The pane is now a tab with its floating placement and size record still attached.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/store/wrap.ts
- size: design
- cause: dock cleanup permissions are validated before the transaction and checked again after the structural move
- confidence: sure

## A replaced drop resolver can still cede its own split to an ancestor
- where: src/dnd/DragEngine/targets.ts:19 (mergedTarget), src/dnd/DragEngine/targets.ts:80 (hitTargetAt)
- scenario: An inner stack's built-in registration cedes points over its body. A second registration for that stack overrides `getDropIntent` and returns its own split at one such point. The merged target keeps the built-in `cedes` callback, which consults the old resolver. If an enclosing target also resolves a split at the point, its split wins without the engine consulting the inner stack's replacement resolver.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited cession predicate still uses the superseded resolver
- confidence: sure

## Split-wrapping a floating pane in a tear-enabled stack skips docking cleanup
- where: src/dnd/structuralDrop.ts:126 (wrapInPlace)
- scenario: Tear a tab out at a configured `tearSize`, then drop the floating pane on the edge of a different pane in a container with `drop.wrap: { strategyId: 'stack', config: { tear: 'float' } }`. The resulting one-tab stack receives a plain move, leaving the floating keys, size record, and tear-time `preferredSize` on the tab. A centre drop creating a tear-enabled stack takes the dock path and restores the original size.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/dnd/DragEngine/accept/check.ts, src/tear.ts
- size: design
- cause: split-created stacks fill their wrapper without planning a dock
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
