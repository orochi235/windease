## The core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer)
- scenario: Call the core child-rectangle helper to measure a container. It queries descendants and reads attributes and parent elements, and childRectsForContainer calls getBoundingClientRect at line 60. A headless host can supply plain rectangle data to the arithmetic helper, but the measurement functions themselves belong in a DOM adapter under the repository's core boundary.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, DOM helper import sites
- size: function
- cause: DOM measurement lives alongside core insertion math
- confidence: sure

## A lock on the new split group leaves a partial wrapped drop behind
- where: src/dnd/structuralDrop.ts:115 (wrapInPlace)
- scenario: Use `drop.wrap` and apply `lock.dragOut` to the new split group from a `node.registered` listener. The store supports setting locks during registration, as in structuralDrop.test.ts. Both panes can enter the new group and the empty inner wrapper is registered, shown and reordered. Moving the dropped pane into that wrapper then throws on the split group's `dragOut` lock. The catch leaves the completed split and empty wrapper in the store, so the intended wrapped drop should either complete or leave the original tree intact.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts, src/store/move/move-node.ts
- size: design
- cause: wrapper fill validates the intermediate parent's departure lock after mutation
- confidence: sure

## Kind-based drop admission uses a stale kind under throttling
- where: src/dnd/acceptsConfig.ts:43 (acceptsConfigAdmits)
- scenario: In a store with a delayed publish, change a visible dragged node from an allowed kind to a disallowed kind with `setKind`, then release it before publication. The kind filter still admits the published kind even though the current node and destination configuration used by the rest of the drop check are read from truth. Changing from a disallowed to an allowed kind causes the reverse false refusal.
- evidence: read
- severity: medium
- size: line
- cause: published lookup in the commit-time admission check
- confidence: sure

## A pinned hover converts the landing index using a different visibility snapshot
- where: src/dnd/seamIndex.ts:53 (seamOfOrderIndex)
- scenario: Start with published order [H, P, A], all visible, with P pinned at slot 1. Hide H with a lifecycle dwell, then drag an external pane to the seam before P while H is still drawn. The seam translates to truth slot 1 and the pin shifts the drop to slot 2. The inverse counts only P before slot 2, so hover reports seam 1, still before P in the drawn list. It should report seam 2, after P, where the drop will land relative to those anchors.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: forward translation uses published visibility and inverse translation uses truth visibility
- confidence: sure

## A one-child horizontal CSS flow uses the vertical insertion midpoint
- where: src/dnd/insertionIndex.ts:73 (axisFromRects)
- scenario: Drop a pane from another container into a horizontal CSS flex row with one existing pane. The React intent hook calls the inference helper for this flow and receives y because there is no second rectangle. With the cursor held above the pane's vertical midpoint, moving from the left half to the right half keeps the seam before the pane. A horizontal row should offer before and after based on x.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: geometry-only inference has a fixed vertical fallback
- confidence: sure

## Hold-to-drag claims are installed on the wrong window for iframe content
- where: src/dnd/touchHold-dom.ts:21 (retainTouchMoveGuard)
- scenario: Render drag handles into a same-origin iframe through a React portal from the outer window. The press tracker follows the handle's owner window, but the touchmove guard listens on the outer window. After the hold arms, a touchmove dispatched inside the iframe never reaches the guard and can scroll or cancel the drag. The guard should follow the same owner window as the rest of the gesture.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, callers retaining the touchmove guard
- size: function
- cause: module-global window and claim registry
- confidence: sure

## Hover can expose an insertion index without any positional resolver
- where: src/dnd/DragEngine/types.ts:38 (DragState.hover.insertIndex)
- scenario: Register a target with only bounds. Reorder its first child in a three-child container whose last child is pinned at slot 2. The implicit append lands in slot 1 and landingIndexFor exposes that seam even though getInsertionIndex is absent. A host using the documented guarantee that a bounds-only target never reports an index can therefore show an unexpected insertion marker. Document the pin-adjusted implicit append so the host can handle it.
- evidence: read
- severity: low
- size: line
- cause: hover type documentation omits pin-adjusted append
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
