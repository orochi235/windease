## Core insertion-index module measures DOM elements
- where: src/dnd/insertionIndex.ts:39 (childRectsForContainer)
- scenario: A consumer using the core entry point can call its exported child-rectangle helper, which queries elements, reads attributes, and calls getBoundingClientRect. Under the audit's adapter boundary, these reads belong in a DOM adapter and the insertion-index module should consume plain bounds.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts, src/react/presets.dropIntent.test.tsx
- size: function
- cause: DOM measurement in the core module
- confidence: sure

## Staggered published ancestry can hang drag hit testing
- where: src/dnd/DragEngine/tree.ts:13 (isWithin)
- scenario: With publication staggered one node per wave, start with A inside B. Queue a metadata update on B first, move A out to the root container, then move B into A before the first wave. When B publishes first, published A still names B as parent and published B now names A. Hover B while dragging an unrelated panel. The ancestry walk follows A and B indefinitely, although the authoritative tree is acyclic.
- evidence: read
- severity: high
- fix: src/dnd/DragEngine/tree.ts
- size: function
- cause: unbounded walk over independently published parent links
- confidence: sure

## A controlled source proposes moving a sibling out of its pinned slot
- where: src/dnd/controlledOrder.ts:49 (commitControlled)
- scenario: A controlled source has [dragged, pinned, other], with pinned holding slot 1. Drop dragged into another container. Its callback receives [pinned, other], although an uncontrolled move runs source-side pin settlement and keeps slot 1, producing [other, pinned]. A host that commits the proposed list gets a different arrangement from the same uncontrolled gesture.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: source proposal filters the moved child without settling held pins
- confidence: sure

## Wrapped split drops can put the wrapper back in the old source parent
- where: src/dnd/structuralDrop.ts:82 (wrapInPlace)
- scenario: Enable Store throttling with a notify window and use the documented drop.wrap stack config. Split a pane from a different parent onto a target. splitInto updates truth, but wrapInPlace immediately reads the pane's published parent, which still names its old container. It registers the wrapper in that old container and moves the pane back out of the split, dissolving the newly created autoUnsplit group when permitted. If the old parent auto-pruned, registering the wrapper throws after the split already committed.
- evidence: read
- severity: high
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: compound mutation reads published membership after reparenting
- confidence: sure

## The splitConfig contract advertises an axis override that commit ignores
- where: src/dnd/DragEngine/types.ts:145 (DragEngineOptions.splitConfig)
- scenario: Supply splitConfig { axis: 'x' } and drop at the top edge of a pane in a horizontal strip, resolving a split on y. The public option says its config is merged over the axis. Store.splitInto constructs { fill: true, ...opts.config, axis: opts.axis }, so the committed strip still uses y.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/types.ts
- size: line
- cause: option documentation reverses axis precedence
- confidence: sure

## A pending reparent lets a drop bypass the actual source's order control
- where: src/dnd/controlledOrder.ts:40 (commitControlled)
- scenario: In a throttled store, move an already-dragged pane from an uncontrolled container into a controlled one through host code. Before publication, release over another uncontrolled container. Acceptance reads the current source parent from truth, but commitControlled checks the old published parent and invokes no callback. The drop writes to the store despite the actual source being controlled. The callback's child list can likewise be stale when a destination's order changed before publication.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: controlled commit reads lagging source membership and order
- confidence: sure

## Auto-scroll stops when the pointer overshoots the scroller
- where: src/dnd/DragEngine/targets.ts:68 (hitTargetAt)
- scenario: Drag toward the bottom of a Container inside its scrollRef and then move the pointer one pixel past the viewport edge. DragController clips the target hit bounds to the scrolling viewport. hitTargetAt skips it and the engine returns before asking scrollStepFor, so the scroller stops even though the documented ramp holds its maximum rate past the edge.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragController.ts
- size: design
- cause: auto-scroll is gated by the clipped drop hit
- confidence: sure

## Flow grid drops use first-row seams for later rows
- where: src/dnd/dropIntent.ts:50 (resolveDropIntent)
- scenario: Use the README's flow CSS grid with four panes in two columns, and drag a pane from another container over the trailing half of the first pane in row two. axisFromRects chooses x from row one. The midpoint scan ignores the cursor's row and returns the seam before the second pane of row one, although the cursor points between the two panes of row two.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts, src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: a single-axis midpoint scan is used for wrapped flow
- confidence: sure

## A clipped drop target gives tear-outs the wrong local origin
- where: src/dnd/DragEngine/types.ts:83 (DropTarget.bounds)
- scenario: Tear a tab into a floating ancestor whose scrollRef has scrolled its content up 100px. The controller registers the clipped visible bounds, with top at 0 rather than the content's top at -100. The tear commit uses those same bounds as the layout origin, so a release at screen y=30 writes local y=30 rather than 130 at scale 1. The clipped extent can also give the floating strategy the wrong container size.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: one bounds callback serves both clipped hit testing and local coordinate conversion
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

<!-- done: 9 findings, files read: 14 -->
