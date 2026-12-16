## Child rectangle harvesting reads the DOM from a core module
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer)
- scenario: The normal React drop-geometry path enumerates descendants and reads their attributes and parent elements here. Its companion childRectsForContainer also calls getBoundingClientRect here. The audit requires these reads to live in a DOM adapter.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/react/dnd/useDropIntentTarget.ts, src/index.ts
- size: design
- cause: DOM harvesting shares the core arithmetic module
- confidence: sure

## A geometry layer can silently discard the target's depth and scrolling
- where: src/dnd/DragEngine/targets.ts:68 (mergedTarget)
- scenario: A headless host registers a nested scroller with bounds, depth 2 and scroll, then adds a same-element accept-policy layer with bounds and present returning true. This layer leaves depth and scroll unspecified. The effective target loses both fields even though registration layering promises to inherit omitted fields. The ancestor can now win the hover tie, and the inner scroller can stop auto-scrolling.
- evidence: read
- severity: medium
- size: function
- cause: optional geometry fields are selected exclusively from a single layer
- confidence: sure

## An unavailable drop element can still replace a live element's seam resolver
- where: src/dnd/DragEngine/targets.ts:49 (mergedTarget)
- scenario: A Container supplies its normal seam resolver. A second useDropTarget for the same ID adds a custom resolver on a conditionally rendered element while the hook stays mounted. When its ref becomes null, bounds fall back to the Container but the custom resolver stays installed. A resolver that reads its ref and returns undefined while absent turns a drop at the Container's first seam into an append.
- evidence: read
- severity: medium
- size: function
- cause: presence gates geometry but never gates resolver selection
- confidence: sure

## An inner stack can resolve the same pointer sample twice
- where: src/dnd/DragEngine/targets.ts:117 (hitTargetAt)
- scenario: Hover over the body of a React stack with no enclosing split available. Its cedes callback is true, so hitTargetAt calls the stack resolver to check for an inner split. candidateFor then calls the same resolver again. The normal stack resolver harvests pane geometry on both calls, and a custom resolver can give a different second answer than the one used for the handoff decision.
- evidence: read
- severity: low
- size: function
- cause: the handoff check discards its own resolution
- confidence: sure

## A split can follow a pane that moves during wrapper ID allocation
- where: src/dnd/structuralDrop.ts:157 (dropSplit)
- scenario: With drop.wrap enabled, the public makeStackId callback runs inside the split transaction after admission and the destination guard. If the callback causes a synchronous host update that moves the onto pane to another strip, splitInto captures that new parent and splits there using the old parent's inherited config. The split should remain tied to the admitted destination.
- evidence: read
- severity: medium
- size: function
- cause: the final destination guard precedes a host callback
- confidence: sure

## Controlled insertion proposes children for a destination that would dissolve
- where: src/dnd/controlledOrder.ts:127 (commitControlled)
- scenario: A controlled autoUnsplit strip contains only an autoPrune wrapper, whose sole pane is dragged onto the strip. The strip's own parent is uncontrolled. The ordinary move would prune the empty wrapper and lift the pane out of the strip, dissolving the strip. The controlled move is admitted too, but its callback receives the pane as the strip's new child and toParentId still names that strip. Following the callback leaves the pane in a strip that the same uncontrolled gesture removes.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts if refusing the unsupported controlled transfer
- size: design
- cause: departure settlement handles replacement in the destination order but omits replacement of the destination itself
- confidence: sure

## A full-width first grid row makes drag seams run down the wrong axis
- where: src/dnd/insertionIndex.ts:91 (axisFromRects)
- scenario: Use a CSS flow grid with a full-width header followed by a row of three cards, with no declared drop axis. The header and first card overlap horizontally and sit in different rows, so the first-two-rect probe returns y. The flow resolver then treats the horizontal card row as a vertical run and can offer the same insertion seam at the left and right of a card. The grid's normal row-wise placement needs x.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: geometry from the first two children overrides the grid's placement direction
- confidence: sure

## Rejection traces accumulate for removed targets and survive drag teardown
- where: src/dnd/reject-trace.ts:8 (traceReject)
- scenario: Enable dnd tracing and drag across a virtualized board that mounts new rejecting drop targets while it scrolls. Each different target ID and reason adds a permanent entry for that gesture, even after the target unregisters. The engine retains the entire set after release or cancel until another drag starts. A long drag can thus retain a growing collection of targets and rejection strings with no bound.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: uncapped per-gesture deduplication retained across teardown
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

<!-- done: 8 findings, files read: 15 -->
