## Core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: The root package exports childRectsForContainer from the core insertion-index module. Calling it to measure drop children queries descendants, reads attributes and parents, and calls getBoundingClientRect. These reads belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts and existing DOM consumers
- size: design
- cause: DOM measurement shares the core arithmetic module
- confidence: sure

## Controlled arrival reuses the moving pane’s pin from its old parent after pruning
- where: src/dnd/controlledOrder.ts:103 (commitControlled)
- scenario: A pin-enabled dock has order [G, A, B]. G is an auto-pruning group containing only S, pinned at index 0 in G. Append S to the dock. An uncontrolled move first assigns S pin 3 in the dock, then prunes G and clamps S to index 2, leaving [A, B, S]. The controlled callback instead uses S’s old pin 0 when settling G’s removal and proposes [S, A, B].
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts if sharing the existing prospective pin calculation
- size: function
- cause: pin lookup uses the source membership during destination settlement
- confidence: sure

## An insertion preview can point to the opposite side of a pin from the committed drop
- where: src/dnd/DragEngine/tree.ts:133 (landingPreviewFor)
- scenario: A dock contains [G, A, B] with B pinned at index 2 and G an auto-pruning group holding only S. Drag S to the seam before B. The hover routes S to the last slot after B. The commit first inserts S there, then prunes G and restores B to slot 2, producing [A, S, B]. The hover should preview S before B.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts if sharing departure settlement
- size: function
- cause: preview routes pins before projecting the source group’s departure
- confidence: sure

## When the drawn anchor disappears the drop can cross hidden children
- where: src/dnd/seamIndex.ts:43 (orderIndexOfVisibleSeam)
- scenario: With a throttled store, the drawn children are [A, B, C] and the user drops at the seam between A and B. B has already moved in truth and the remaining order is [A, H, C], where H is hidden. The forward scan inserts after H before C. The documented fallback is immediately after the previous surviving anchor A, before H. Showing H later exposes the changed order.
- evidence: read
- severity: low
- size: function
- cause: later anchors take precedence over the documented previous-anchor fallback
- confidence: sure

## A split wrapper can be removed by its registration listener after the split commits
- where: src/dnd/structuralDrop.ts:149 (wrapInPlace)
- scenario: A host listens for node.registered and synchronously unregisters newly created groups of a particular kind, such as a wrapper kind removed by its workspace policy. A drop with drop.wrap using that kind first commits splitInto, then registers the wrapper outside the split’s structural guard. The listener removes the wrapper and showNode throws. The error is traced and the unwrapped split survives, despite the operation requiring a wrapped pane.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: wrapper creation runs outside the compound structural change
- confidence: sure

## A split can commit in a different container using the original container’s configuration
- where: src/dnd/structuralDrop.ts:110 (dropSplit)
- scenario: The engine accepts a split onto B in dock X. A synchronous splitDrop transaction.begin handler moves B to dock Y, for example while reconciling a pending host layout change. dropSplit has already captured X’s inherited options and drop.wrap. Within the transaction it only rechecks the wrapper ID and optional dock source. splitInto resolves B’s current parent Y and splits it there with X’s options, even if Y declares accepts: false. The drop should stay bound to the destination it checked.
- evidence: read
- severity: medium
- size: function
- cause: split destination is unguarded across transaction.begin
- confidence: sure

## A superseded stack resolver can still hand off a custom inner split
- where: src/dnd/DragEngine/targets.ts:80 (hitTargetAt)
- scenario: A stack nested in a split-enabled dock has its preset drop registration, then a useDropTarget registration with a custom getDropIntent resolving a split over the stack body. mergedTarget takes the new resolver but inherits the preset cedes callback, which consults its own older resolver. Over a point both the outer dock and the new inner resolver would split, that older callback can yield the point and the engine splits the outer dock. The target’s actual split answer should keep the hover.
- evidence: read
- severity: medium
- size: function
- cause: inherited cession uses the superseded resolver
- confidence: sure

## A tiled pane is refused as a floating dock transfer
- where: src/dnd/DragEngine/tree.ts:94 (sourceFloatStrategy)
- scenario: A host uses floatingStrategy(stripStrategy) for a mixed dock and drags an ordinary tiled child, whose placement has no floating flag, into a controlled stack with tear: 'float'. The source parent’s float hook classifies every child as a float. Acceptance then refuses docking into the controlled stack, so its ordinary insert callback never receives the tiled pane.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/layout/floating.ts, src/layout/desktop.ts and strategy wrappers that forward float hooks
- size: design
- cause: strategy-level capability substitutes for the child’s floating status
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
