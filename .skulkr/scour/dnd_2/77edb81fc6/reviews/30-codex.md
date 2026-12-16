## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: The root export exposes childRectsForContainer from a core module. Calling it to enumerate panes requires a DOM Element and invokes querySelectorAll, getAttribute and getBoundingClientRect from outside the DOM adapter boundary.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: design
- cause: DOM harvesting shares the pure insertion module
- confidence: sure

## A portal target can override the seam in the active pointer document
- where: src/dnd/DragEngine/targets.ts:16 (mergedTarget)
- scenario: Extend the two-document registration in DragController.test.ts by giving the first registration insertion index 0 and the later portal registration index 1. Drag in the first document into a destination containing one pane. The portal's element is unavailable to the active pointer and the hit uses the first element, but the drop uses the portal's resolver and appends after the pane. The active document's seam would put the source before it.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.test.ts
- size: function
- cause: resolver precedence ignores the geometry availability used for hit testing
- confidence: sure

## Same-ID target stacking drops omitted geometry fields when a presence callback exists
- where: src/dnd/DragEngine/targets.ts:49 (mergedTarget)
- scenario: A headless host registers a target over a scaled layout with bounds and scale, then adds an accept-policy layer over the same bounds with present returning true and no scale. The registration contract inherits omitted fields, but the geometry getter reads only the later layer. A torn tab lands at a screen-pixel offset treated as a layout-pixel offset, so cursor x=100 on a 2× target writes x=100 instead of x=50.
- evidence: read
- severity: medium
- size: function
- cause: geometry getters bypass field-wise layer fallback
- confidence: sure

## A controlled destination is offered a child order for a group the drop would dissolve
- where: src/dnd/controlledOrder.ts:120 (commitControlled)
- scenario: Use the dissolving-destination fixture in DragEngine.structural-safety.test.ts with the outer container uncontrolled and register an order callback on the destination itself. Its only child is an auto-pruning group containing the dragged pane. An uncontrolled drop into the destination prunes the inner group and unsplits the destination, leaving the pane in the outer container. The controlled path instead sends the destination owner [source] and identifies the destination as toParentId, proposing a tree that retains the group the drop would remove.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: controlled commit models promotion of a child group but omits promotion out of the destination itself
- confidence: sure

## New-stack commit keeps an obsolete decision about whether to dock the source
- where: src/dnd/structuralDrop.ts:58 (dropStack)
- scenario: In the headless new-stack path with tear: 'float', use floatingStrategy with an inner tiling strategy for the source parent. At first the source has placement.floating=true. A dockStack transaction.begin listener converts it into a tiled pane and records the new state. The admission recheck now classifies the drop as a plain stack, but the commit reuses the already-chosen float strategy and still applies float cleanup and release. The inverse transition also leaves float metadata behind in a headless engine without a ContainerHost.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: source float eligibility is captured before transaction observers run
- confidence: sure

## Hover checks ancestor visibility before ruling out targets by bounds
- where: src/dnd/DragEngine/targets.ts:107 (hitTargetAt)
- scenario: Register the nested split containers of a workspace, then drag in a separate root. Every pointer sample builds a full ancestor array for every registered split even when its bounds are nowhere near the cursor. A chain of depth D alone visits at least D(D+1)/2 ancestors per sample and allocates D arrays. This work is independent of the number of prospective destination items.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: full ancestry traversal runs before geometric rejection and repeats common ancestors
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
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts

<!-- done: 6 findings, files read: 15 -->
