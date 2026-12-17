## Core insertion helpers read the DOM
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: Reading child geometry for a drop calls querySelectorAll, closest and getBoundingClientRect from the same core module that computes headless insertion indexes → the DOM reads belong in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/Container.tsx, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: design
- cause: DOM geometry harvesting lives in the core insertion module
- confidence: sure

## A floating child outside the tiled stack is treated as a tearable tab
- where: src/dnd/DragEngine/tree.ts:65 (tearStrategyFor)
- scenario: Put a floating pane and a tiled tab in a floating strategy wrapping a stack with tear set to float, and drag the floating pane to the nearest outer floating ancestor → the engine reports a tab tear and floats the pane using the stack's tear sizing, although the pane was never a tab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the tear path checks the parent's stack options without checking whether the stack includes the dragged child
- confidence: sure

## A hidden-by-layout tab can still claim headless drops
- where: src/dnd/DragEngine/tree.ts:23 (dropBranchVisible)
- scenario: Register bounds for two container tabs in a headless stack, then switch the active tab with both registrations still present → a deeper target inside the now-inactive tab can win the hover because its lifecycle and its ancestors' lifecycles remain visible.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: branch visibility ignores the layout's shown children
- confidence: sure

## The controlled drop callback can receive a different order from the accepted trial
- where: src/dnd/controlledOrder.ts:130 (commitControlled)
- scenario: Attach a strategy whose land hook uses store.setChildOrder to put arrivals first. Drop onto the end of a controlled destination → the trial and accept policy see the arrival first, then the callback is handed an order with the arrival last.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/apply.ts
- size: design
- cause: the callback order is reconstructed from pre-drop state instead of read from the accepted trial
- confidence: sure

## Paint-stack hit testing reads the DOM outside a DOM adapter
- where: src/dnd/paint-stack.ts:46 (topmostAt)
- scenario: Overlap two registered targets at the same depth → the controller calls topmostAt, which queries the browser's elementsFromPoint from a core DnD file. The browser query belongs in a DOM adapter.
- evidence: read
- severity: low
- fix: src/dnd/paint-stack-dom.ts, src/dnd/DragController.ts
- size: design
- cause: browser paint-stack inspection lives in the core DnD tree
- confidence: sure

## A hand-set preview discards the supplied incoming layout item
- where: src/dnd/hand-preview.ts:67 (tryHandPreview)
- scenario: Set a preview on an empty strip with an incoming ID and an insertItem carrying its preferred size before the host registers that ID. LayoutPreview accepts the item and describes it as incoming layout data → no preview is shown. With a registered ID the trial instead reads its store record and still drops the supplied item.
- evidence: read
- severity: low
- fix: src/container-host/host.ts, src/layout-types.ts
- size: design
- cause: the hand preview accepts a strategy-level input shape but only supports trialing a store move
- confidence: sure

## A flow container's inactive stack configuration can turn a transfer into a tear
- where: src/dnd/DragEngine/tree.ts:43 (dropStackSelection)
- scenario: Render a container in CSS flow while retaining a stack strategy ID and tear: float configuration, then drag one of its ordinary flow children onto an outer desktop → the engine treats it as a tab tear and can apply the configured tear size even though the immediate parent uses CSS layout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stack selection consults the strategy even under render: flow
- confidence: sure

## Files read

src/dnd/DragEngine/index.ts
src/dnd/DragEngine/landing.ts
src/dnd/DragEngine/samples.ts
src/dnd/DragEngine/targets.ts
src/dnd/DragEngine/tree.ts
src/dnd/DragEngine/types.ts
src/dnd/acceptsConfig.ts
src/dnd/controlledOrder.ts
src/dnd/dropIntent.ts
src/dnd/edgeScroll.ts
src/dnd/hand-preview.ts
src/dnd/insertionIndex.ts
src/dnd/paint-stack.ts
src/dnd/reject-trace.ts
src/dnd/seamIndex.ts
src/dnd/structuralDrop.ts
src/dnd/touchHold-dom.ts
src/dnd/touchHold.ts
<!-- done: 7 findings, files read: 18 -->
