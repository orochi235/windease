## Core insertion-index module reads the DOM
- where: src/dnd/insertionIndex.ts:34 (childElementsForContainer), src/dnd/insertionIndex.ts:57 (childRectsForContainer)
- scenario: Measuring the children of an ordinary drop target through the exported helper queries DOM descendants, reads attributes and parent elements, and calls getBoundingClientRect inside a core module. The DOM reads belong in a DOM adapter under the repository boundary.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex-dom.ts, src/index.ts, src/react/index.ts, src/react/dnd/useDropIntentTarget.ts, src/react/Container.tsx, src/react/focus/useFlowGeometry.ts
- size: function
- cause: DOM measurement colocated with pure index arithmetic
- confidence: sure

## A split can commit after the target changes its acceptance policy
- where: src/dnd/structuralDrop.ts:114 (dropSplit)
- scenario: An accepted split enters the splitDrop transaction. A transaction.begin listener sets accepts to false or changes it to exclude the source's kind. The destination guard checks identities, strategy and parentage only, and splitInto checks store locks, so the split still changes the tree after the target has refused the drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: missing acceptance recheck at the mutation boundary
- confidence: sure

## A stack drop can commit after the target changes its acceptance policy
- where: src/dnd/structuralDrop.ts:30 (dropStack)
- scenario: An accepted stack drop wraps two panes. A transaction.begin listener changes the destination config to accepts: false. The stack write still proceeds because the store revalidates structural permissions and has no knowledge of drag-only acceptance. The drop should leave the panes in place once the destination refuses it.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: missing acceptance recheck at the mutation boundary
- confidence: sure

## Split creation uses stale wrapper and inherited settings after transaction.begin
- where: src/dnd/structuralDrop.ts:86 (dropSplit)
- scenario: A splitDrop transaction.begin listener changes the same destination's reorder, touchScroll or drop.wrap setting. The guard allows the destination to proceed with its unchanged strategy and identity, but the split and its source wrapper use the old settings captured before the listener ran. The new group should inherit the current settings or the operation should decline the stale plan.
- evidence: read
- severity: medium
- size: function
- cause: creation config captured before reentrant transaction observers
- confidence: sure

## Concurrent drag engines share refusal trace history
- where: src/dnd/reject-trace.ts:3 (traceReject)
- scenario: Two independent drag engines use stores with the same target IDs and both enable dnd tracing. Once both drags have started, a refusal on the first suppresses the matching first refusal on the second. Starting another drag also clears suppression for the first drag, allowing its repeated frame messages through. Each drag should deduplicate its own refusals.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/accept/check.ts, src/dnd/acceptsConfig.ts
- size: design
- cause: module-wide deduplication state
- confidence: sure

## A controlled ancestor can be rewritten without its order callback
- where: src/dnd/controlledOrder.ts:33 (controlsDeparture)
- scenario: A controlled parent P contains an autoUnsplit container D. D's only child is an autoPrune group G whose only child is X. Drag X from G into D as an insert. The projected departure stops at D and the guard exempts G's removal because D owns its slot. The real move prunes G and then unsplits D, replacing D with X in P's order without asking P's controller.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: design
- cause: departure projection stops before destination coalescence
- confidence: sure

## A hover reports the pre-pruning seam when the destination has no pins
- where: src/dnd/DragEngine/tree.ts:136 (landingPreviewFor)
- scenario: An unpinned row has visible children [group, A, B], with X the only child of the autoPrune group. Hover X over the seam before B. The hover reports insertIndex 2, but committing the same drop prunes the group and leaves [A, X, B], so X takes visible seam 1. A headless overlay using the advertised landing index gets the wrong slot.
- evidence: read
- severity: medium
- size: function
- cause: no-pin early return skips source departure
- confidence: sure

## A docked stack drop can follow a tab into a different container during transaction.begin
- where: src/dnd/structuralDrop.ts:23 (dropStack)
- scenario: Drag a floating pane onto a pane in a strip to create a new tear-enabled stack. A dockStack transaction.begin listener reparents the onto-pane to another strip. Both before and after that move destination() returns the new stack ID, so the dock recheck allows it. stackNodes then reads the onto-pane's new parent and creates the stack there, outside the accepted drop target.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts
- size: function
- cause: new wrapper ID substitutes for original destination identity
- confidence: sure

## A registered node that loses its container still blocks its enclosing drop target
- where: src/dnd/DragEngine/targets.ts:70 (hitTargetAt)
- scenario: Register an outer target and a deeper empty child container with overlapping bounds. Call store.removeContainer on the child while keeping its target registration alive. The child still wins the hit test because its node and lifecycle remain valid. Acceptance then rejects it for lacking a container, so the outer target never gets the drop. The hit test should skip the child once it loses the capability.
- evidence: read
- severity: medium
- size: line
- cause: hit eligibility checks lifecycle but omits container capability
- confidence: sure

## The midpoint helper accepts bounds for the wrong axis
- where: src/dnd/insertionIndex.ts:17 (insertionIndexByMidpoint)
- scenario: A typed caller passes horizontal bounds such as [{ left: 0, right: 100 }] with axis 'y'. The signature accepts the pair, then the vertical branch reads absent top and bottom fields and returns 1 for every cursor. The API should reject mismatched axis and bounds at compile time.
- evidence: read
- severity: low
- size: design
- cause: bounds union independent of the axis discriminator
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

<!-- done: 10 findings, files read: 15 -->
