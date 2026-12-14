## The rectangle harvester reads the DOM from a core module
- where: src/dnd/insertionIndex.ts:39 (childRectsForContainer)
- scenario: A host calls the rectangle harvester to measure children for a drop → the core insertion-index module queries elements and calls getBoundingClientRect directly. The project boundary places this measurement in a DOM adapter and leaves the core midpoint logic operating on plain bounds.
- evidence: read
- severity: low
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM harvesting lives beside core insertion arithmetic
- confidence: sure

## A split with drop.wrap can put the dragged pane back in its old parent
- where: src/dnd/structuralDrop.ts:81 (wrapInPlace)
- scenario: Enable store throttling, then drag a pane from a root strip onto another strip's split band with drop.wrap configured → splitInto moves the pane in truth, but the synchronous follow-up still sees its old published membership. It registers the wrapper in the source strip and moves the pane there, which can dissolve the new split. The wrapper should occupy the dragged pane's slot in the new split.
- evidence: read
- severity: medium
- size: line
- cause: published parent and order read during a compound mutation
- confidence: sure

## A controlled source reports an order that moves a pinned sibling
- where: src/dnd/controlledOrder.ts:48 (commitControlled)
- scenario: Drag A out of a controlled source ordered [A, B, P, C], with P pinned at index 2 → the source callback receives [B, P, C]. A store move repairs the source order to [B, C, P], keeping P in its still-existing slot. The controlled callback should report that same order.
- evidence: read
- severity: medium
- size: function
- cause: removal computes a filtered source order without the store's pin repair
- confidence: sure

## A wrapping CSS grid resolves a second-row drop against the first row
- where: src/dnd/insertionIndex.ts:23 (insertionIndexByMidpoint)
- scenario: Use the README's CSS-grid flow zone with four equal-width panels arranged two per row. Drop over the left half of the first panel in row two → flow infers x, and midpoint scanning immediately returns seam 0 at the first panel in row one. The second-row panel's preceding seam is 2.
- evidence: read
- severity: medium
- fix: src/dnd/dropIntent.ts, src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: one-axis scan assumes monotonic midpoints across rows
- confidence: sure

## A pinned drop exposes two different public insertion indices
- where: src/dnd/DragEngine/targets.ts:116 (candidateFor)
- scenario: Drag an external pane to seam 0 of a strip whose first child is pinned at 0 → the hover reports insertIndex 1 and retains intent { kind: 'insert', index: 0 }. A host reading the intent draws a different insertion line from a host reading insertIndex. Keep the original request internal and expose the resolved seam consistently.
- evidence: read
- severity: low
- size: function
- cause: adjusted seam is copied to one public field only
- confidence: sure

## Split configuration accepts an axis override that the drop silently ignores
- where: src/dnd/DragEngine/types.ts:147 (DragEngineOptions.splitConfig)
- scenario: A typed host supplies splitConfig with axis x, as the option's merge contract allows, and drops on the cross edge of a horizontal strip → splitInto and the preview both overwrite it with the intent's y. The cross-axis rule should be reflected in the option's contract and types.
- evidence: read
- severity: low
- size: design
- cause: a reserved derived key is declared overridable
- confidence: sure

## A custom touch host cannot suppress only its claimed finger in a batched move
- where: src/dnd/touchHold-dom.ts:8 (onTouchMove)
- scenario: A host claims one touch identifier while a second finger is free. When a cancelable touchmove includes both fingers in changedTouches, the first match causes preventDefault on the whole event, which cancels the unclaimed finger's default behavior too. The identifier-specific contract should describe the event-wide cancellation.
- evidence: read
- severity: low
- size: design
- cause: per-touch matching feeds event-wide cancellation
- confidence: sure

## A newly cyclic destination still shows an accepted hover until publication
- where: src/dnd/DragEngine/tree.ts:13 (isWithin)
- scenario: With store throttling enabled, drag group A while the host reparents a registered target B under A. Before the next publication, move over B → checkAccept reads B's truth container but the ancestry walk reads its former published parent, so the hover can accept a cycle that moveNode rejects at release.
- evidence: read
- severity: medium
- size: line
- cause: prospective cycle check walks published ancestry
- confidence: sure

## A tab can still tear after the host disables tear
- where: src/dnd/DragEngine/tree.ts:35 (tearStrategyFor)
- scenario: With store throttling enabled, disable tear on the source stack via updateContainerConfig during an active tab drag and release on its floating ancestor before publication → both hover and commit still read tear: 'float' from the published stack and float the tab. Drop policy should use the configuration in effect at release.
- evidence: read
- severity: medium
- size: function
- cause: tear classification reads published configuration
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
