## An unregistered store node can keep claiming hover and block its live parent
- where: src/dnd/DragEngine/targets.ts:70 (hitTargetAt)
- scenario: A headless host registers a root and its deeper child with fixed bounds, then unregisters the child from the store while retaining its target registration. The deeper target still wins hit-testing inside its old bounds, so acceptance rejects the missing node instead of finding the live root underneath.
- evidence: read
- severity: medium
- size: line
- cause: hit-testing only checks registration geometry and collapse
- confidence: sure

## The core insertion-index module reads the DOM directly
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: The same core module that exports the headless midpoint calculation also traverses Element descendants and attributes in childElementsForContainer and measures them with getBoundingClientRect in childRectsForContainer. These are DOM reads outside React and outside a *-dom.ts adapter.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx
- size: function
- cause: DOM harvesting lives in the midpoint module
- confidence: sure

## Docking onto a tab can dissolve the destination halfway through the drop
- where: src/dnd/DragEngine/tree.ts:45 (dockingFromFor)
- scenario: Inside a root, create a tear-enabled stack with autoUnsplit and give it one tab, an autoPrune desktop containing one window. Drag that window onto its desktop tab with a stack intent. The desktop's float hook selects the dock-and-activate path. The move empties and prunes the desktop, which leaves the stack with one child and dissolves it. Activating the window in the vanished stack then throws after the tree has changed. The ordinary stackNodes path preflights this topology and refuses before mutation.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts, src/dnd/DragEngine/commit/drop.ts, src/store/wrap.ts
- size: function
- cause: special docking path bypasses destination coalescence validation
- confidence: sure

## The midpoint API accepts bounds that lack the coordinates it reads
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A host passes its existing top and bottom measurements for two panes but supplies 'x' when switching orientation. The declared union accepts the old measurements. Both horizontal midpoints become NaN and every cursor position returns the trailing seam. Tying the coordinate shape to the axis would catch the mismatch at the call.
- evidence: read
- severity: low
- size: design
- cause: axis and rectangle shape are independent in the signature
- confidence: sure

## An optional split wrapper can change the pane sizes shown in the preview
- where: src/dnd/structuralDrop.ts:82 (wrapInPlace)
- scenario: Enable drop.wrap for a stack and split in a pane whose hints.sizing requests content sizing. The layout preview feeds the source pane and its hints directly to the strip. After commit the strip sizes a newly created wrapper that has no content-sizing hint, so the measured pane's extent can be replaced by a fill share. The documented layout preview promises the committed pane sizes.
- evidence: read
- severity: medium
- fix: src/layout/split-preview.ts, src/container-host/compute.ts
- size: design
- cause: preview and commit use different strip children for a wrapped split
- confidence: likely

## A throttled reorder can make a drop land beside the wrong pane
- where: src/dnd/seamIndex.ts:28 (orderIndexOfSeam)
- scenario: With notification throttling enabled, the host still draws A, B when setChildOrder has already changed truth to B, A. Drop a child from another parent at seam 0, just before the displayed A. The translator reads the published order and returns 0. The store splices that index into truth, committing source, B, A instead of inserting the source immediately before A in the latest order.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: a published position is committed as an index into the latest order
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

<!-- done: 6 findings, files read: 14 -->
