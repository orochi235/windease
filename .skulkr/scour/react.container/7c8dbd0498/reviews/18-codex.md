## A memoized child can move to the end of its Zone without any JSX reorder
- where: src/react/ParentContext.tsx:63 (useChildRegistry.snapshot)
- scenario: A Zone renders three panels A, B, C without order props, with B wrapped in React.memo and its props stable. On a parent render where A and C render again and B skips, the registry sees A and C after reset and appends B from the previous entries. The default Zone reconciliation writes A, C, B into the store even though B stayed in the middle of the JSX.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations treated as a complete ordering
- confidence: sure

## Changing a chrome handler can violate React hook order
- where: src/react/NodeRenderer.tsx:54 (ChromeSlot)
- scenario: A Root keeps the same store and panel but switches its panel chrome between two handlers, one calling useState and the other calling useState and useEffect. Both fit ChromeHandler, and ChromeSlot explicitly supports handlers using hooks. It calls the replacement in the same component with the same node and kind key, so React throws on the extra hook or a subsequent switch back.
- evidence: read
- severity: medium
- size: design
- cause: hook lifetime tied to the dispatch key instead of the handler
- confidence: sure

## An incoming drop goes to the end of a flow container despite an earlier insertion index
- where: src/react/Container.tsx:578 (StoreContainer)
- scenario: A flow Container with raise enabled renders A and B. Drop C from another container before A. The store inserts C at index 0 and emits node.moved, while the slot cache updates only on node.reordered. The DOM still shows A, B, C, so the drop lands at the opposite end from the indicated slot.
- evidence: read
- severity: medium
- size: function
- cause: flow slot cache ignores cross-parent insertion
- confidence: sure

## An armed seam can destroy a pane after a resize lock takes effect
- where: src/react/AffordanceHandle.tsx:115 (AffordanceHandle permitsBury)
- scenario: Arm a strip's destroy-on-overshoot seam. A host locks either affected pane's resize axis in a capture-phase pointerup handler before the seam receives the same release. The seam is still mounted, and permitsBury checks membership, arrange and destroy permissions only. The armed release unregisters the victim even though the host dispatch path would now refuse that seam under the documented resize lock.
- evidence: read
- severity: medium
- size: function
- cause: bury commit omits the affected panes' current resize permissions
- confidence: sure

## A flow split preview paints underneath the pane it should shade
- where: src/react/Container.tsx:335 (FlowSplitPreview)
- scenario: Use a flex flow Container with splitOnDrop and raise enabled. Hover a split over the second pane with opaque chrome. The pane wrapper has z-index 1 or higher from its store rank, while the preview always uses z-index 0. The preview is hidden under the pane rather than shading the prospective half.
- evidence: read
- severity: medium
- size: function
- cause: measured split preview discards the target pane's depth
- confidence: sure

## The imperative README example renders an empty container
- where: src/react/Container.tsx:394 (StoreContainer)
- scenario: Copy the README's Imperative API example. It registers and shows p1 but passes no chrome to Container, so chromeChildren is empty and the visible pane gets no DOM wrapper or contents. The example needs a chrome handler to demonstrate rendering the pane it creates.
- evidence: read
- severity: low
- fix: README.md
- size: line
- cause: example omits the chrome handler needed to render the pane
- confidence: sure

## A same-parent drop can leave a raised pane in its old visual slot
- where: src/react/Container.tsx:442 (StoreContainer)
- scenario: A flow Container with reorder and raise enabled shows A, B, C. Raise A so its store order becomes B, C, A while the DOM stays A, B, C. Drag A after C. The drop correctly requests the last store index, but A already holds it, so reorder emits no event. The visual slot cache never changes and A stays at the front despite the drop.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/DragEngine/commit/drop.ts
- size: design
- cause: a visual move is treated as a store-order no-op
- confidence: sure

## Raising a grid pane leaves drop hit-testing in the old order
- where: src/react/Container.tsx:579 (StoreContainer)
- scenario: In a one-column grid Container with raise enabled and default index-based drops, raise the first pane A. The strategy now places B, C, A top to bottom, while the renderer leaves the DOM in A, B, C order. Hover an incoming pane between B and C. The drop target scans A's midpoint first because its coordinate sort applies only to strip, so it chooses the seam before A instead of the seam before C.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: placed grid hit-testing assumes DOM order is placement order
- confidence: sure

## Files read
src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 8 findings, files read: 6 -->
