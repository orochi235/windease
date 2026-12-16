## An inactive target registration supplies the active document's drop resolver
- where: src/dnd/DragEngine/targets.ts:17 (mergedTarget)
- scenario: Extend the same-ID cross-document registration setup in DragController.test.ts with a local insertion resolver and a later portal insertion resolver. A drag in the local document hits the local bounds, but the portal's resolver still replaces the local one and can calculate a seam against its own children or return undefined and cause an append. Use the resolver associated with geometry available to the active pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only geometry is selected by registration presence
- confidence: sure

## Core insertion helpers read and measure DOM elements
- where: src/dnd/insertionIndex.ts:49 (childElementsForContainer, childRectsForContainer)
- scenario: The root entry point exports childRectsForContainer from the same core module used for headless midpoint insertion. Calling the harvester queries DOM descendants and reads their bounding boxes. DOM reads belong in an adapter under the repository boundary specified for this review.
- evidence: read
- severity: low
- fix: src/index.ts, src/react/dnd/useDropIntentTarget.ts, src/dnd/insertionIndex-dom.ts
- size: function
- cause: DOM harvesting lives beside arithmetic in core
- confidence: sure

## A controlled source callback loses the destination seam
- where: src/dnd/controlledOrder.ts:112 (commitControlled)
- scenario: Register an order callback for the source only and drag its pane into an uncontrolled destination containing A and B. Dropping before A and dropping after B send identical source orders and identical change objects, and neither drop writes to the store. The README assigns the destination move to the host in this case, but the callback provides no destination index or proposed destination order with which to reproduce the gesture.
- evidence: read
- severity: medium
- fix: README.md
- size: design
- cause: only the destination callback receives the destination proposal
- confidence: sure

## A zero-width strip pane can capture a structural drop
- where: src/dnd/dropIntent.ts:66 (resolveDropIntent)
- scenario: Use a horizontal strip with a pane resized to zero width, as exercised by strip.collapse.test.ts, and enable stack or split drops. On the pane's x coordinate, its zero-width rect passes the hit test and both main-axis band comparisons fail. If it wins the depth comparison, a pointer halfway down the seam stacks onto the invisible pane, or a pointer near the top splits it. The seam should remain available for insertion or a hit on an actual visible pane.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inclusive hit test treats zero-area rects as structural targets
- confidence: sure

## Stack drops can commit without docking after tear is enabled at transaction begin
- where: src/dnd/structuralDrop.ts:59 (dropStack)
- scenario: Drag a desktop window with placement x/y onto a tab in an existing stack whose tear setting is initially off. Have a transaction.begin listener enable tear: 'float' when stackDrop begins. Commit admission now projects docking with x/y removed, but dropStack captured no dock plan before the listener ran and moves the window into the tear-enabled stack with its original desktop metadata still attached.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: stack docking strategy captured before commit admission
- confidence: sure

## Kind rejection rebuilds the full allowed-kind list on every hover sample
- where: src/dnd/acceptsConfig.ts:46 (acceptsConfigAdmits)
- scenario: A workspace generates its allowed panel kinds from its registered extensions and sets accepts.kinds on a one-pane target. Moving an unlisted kind over it scans the entire allowlist each time and joins it into a diagnostic string before the trace guard runs, even with tracing disabled. The work grows with registered kinds while the prospective item count stays fixed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uncached kind lookup and eager trace formatting
- confidence: sure

## Rejection trace deduplication retains departed targets for the life of a drag
- where: src/dnd/reject-trace.ts:10 (traceReject)
- scenario: Enable dnd tracing while diagnosing a workspace that registers and unregisters drop targets as the user scrolls through it. Holding one drag over successive targets configured with accepts: false adds a distinct retained string for every target visited, even after those targets unregister. The set has no size limit, and ending the drag leaves its strings in the engine until the next successful drag begins.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: unbounded per-target deduplication with reset at the next begin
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

<!-- done: 7 findings, files read: 15 -->
