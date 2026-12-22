## A headless split can resolve its new tab wrapper as the old destination's strategy
- where: src/dnd/DragEngine/tree.ts:136 (splitDockingFrom)
- scenario: Render a strip destination with a headless ContainerHost, configure its split drop to wrap arrivals in the built-in stack with tear enabled, and drop a floating desktop pane onto one of its children using an engine without a stack lookup. The synthetic wrapper reuses the destination's lifecycle identity, so effectiveStack's fallback reads the already-drawn strip note before it can resolve the built-in stack. The split still creates the tab wrapper but skips docking, leaving the floating placement and size bookkeeping on the tab and skipping release of the float strategy's old state.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: prospective wrapper inherits the live destination's strategy lookup identity
- confidence: sure

## Dragging a minimized floating window into tabs leaves its float metadata attached
- where: src/dnd/DragEngine/tree.ts:166 (sourceFloatStrategy)
- scenario: Tear a tab into a desktop that has an inner icon layout and uses minimize: 'icon'. Minimize the window and drag its visible icon into a tear-enabled stack. The desktop float hook now classifies the pane as an icon, so the engine uses a plain move even though the pane still has the coordinates and size record from floating. The old coordinates survive and the preferred size that the tear replaced is never restored. Structural wrap docking already checks whether the float hook still owns metadata as well as whether the pane is currently floating.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current layout classification substitutes for ownership of float metadata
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

<!-- done: 2 findings, files read: 18 -->
