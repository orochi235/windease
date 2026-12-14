## DOM measurement lives in the core insertion-index module
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer and childRectsForContainer)
- scenario: The public child rectangle helper queries and measures DOM elements from a core module. Headless code can compute insertion indices from plain rectangles, but the core module also implements the DOM reads that the adapter boundary is meant to own.
- evidence: read
- severity: low
- fix: src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/Container.tsx, src/react/focus/useFlowGeometry.ts
- size: design
- cause: DOM harvesting and midpoint arithmetic share a core module
- confidence: sure

## Kind filtering uses the source’s old kind during a publication delay
- where: src/dnd/acceptsConfig.ts:43 (acceptsConfigAdmits)
- scenario: With throttled publication, change a dragged node’s kind from `panel` to `tool` via `store.setKind` and release before the update publishes. A target accepting only `panel` still accepts the drop, even though the release checks run against the current store and the source is already a `tool`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the kind check reads published state while the surrounding drop checks read truth
- confidence: sure

## A split with drop.wrap can leave a completed split and an empty wrapper
- where: src/dnd/structuralDrop.ts:71 (dropSplit), src/dnd/structuralDrop.ts:113 (wrapInPlace)
- scenario: Enable drop.wrap and give newly registered split groups lock.arrange from a node.registered listener, as the structural drop tests already do for initial fills. Drop on a split edge. splitInto fills the new group, then wrapInPlace registers and shows the inner wrapper. Its reorder throws on the split group's arrange lock. The catch leaves the visible wrapper empty, with the dropped pane beside it and the split already committed.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: wrapping is a second independently guarded mutation after the split commits
- confidence: sure

## A controlled insert into a tear-enabled stack drops the docking cleanup
- where: src/dnd/controlledOrder.ts:49 (commitControlled)
- scenario: Tear a tab into a floating ancestor, then drop it at an insertion seam of a stack with tear enabled and controlled child order. The accept check projects the docked placement, but following the documented order callback only reparents the tab and clears any grid cell. It retains the floating keys, size record and preferred size written by the tear. An otherwise identical uncontrolled insert runs dockNode and restores the tab’s size and placement.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/dnd/DragEngine/accept/check.ts
- size: design
- cause: the controlled proposal carries order and cell removal but omits the dock operation
- confidence: sure

## The touch-move guard listens in the wrong window for a portaled drag grip
- where: src/dnd/touchHold-dom.ts:21 (retainTouchMoveGuard)
- scenario: Portal a touchScroll hold grip into a scrollable same-origin iframe from the parent React app. pointerDrag tracks the iframe pointer and touch events through targetWindow, but retainTouchMoveGuard installs on the parent window. A touch can arm the drag, then start native scrolling in the iframe and cancel it when the finger moves.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: guard registration and touch claims are global instead of scoped to the pointer's window
- confidence: sure

## Pin-adjusted hover indices count children that differ from the displayed list
- where: src/dnd/DragEngine/tree.ts:109 (landingIndexFor), src/dnd/seamIndex.ts:41 (seamOfOrderIndex)
- scenario: With lifecycle publication dwell enabled, hide a target's visible first child pinned at slot 0. While the child still renders, drag an external panel to seam 0. The pin sends the real drop to slot 1, past that child, but the reverse conversion skips it because truth already says hidden, so the hover still reports seam 0 before the displayed pin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the forward seam uses the displayed snapshot and the reverse seam uses truth visibility
- confidence: sure

## Midpoint insertion accepts rectangles that lack coordinates for the chosen axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A headless caller passes horizontal bounds [{ left: 0, right: 100 }] with axis 'y'. The call typechecks, reads missing top and bottom coordinates, and returns the append index even for a cursor before the child. The signature should reject that pairing and mixed-axis arrays.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the axis and rectangle types are independent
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
