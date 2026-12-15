## A registration in another document masks the local drop surface
- where: src/dnd/DragController.ts:346 (registerDropTarget)
- scenario: Register the same node's drop surface in the main document and then in a same-origin iframe. Begin a drag in the main document with its targetWindow. The newer iframe layer supplies the merged bounds callback, which returns null for the main document. The registered main-document surface cannot receive a drop.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts, src/dnd/DragEngine/types.ts
- size: design
- cause: registration precedence is resolved before document eligibility
- confidence: sure

## Wrap acceptance omits the sizing hints the wrapper inherits
- where: src/dnd/DragEngine/accept/prospective.ts:172 (projectedWrapItems)
- scenario: Split onto a pane with a 300px minimum width in a destination whose custom canAccept sums minimum widths. The stand-in contains the onto ID and placement but no hints, so the policy can admit a combination that exceeds its width budget. splitInto installs the wrapper with the onto pane's minimum width.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: wrapper projection omits replacementSizingHints
- confidence: sure

## Release can commit after the active target layer has been removed
- where: src/dnd/DragEngine/engine.ts:339 (drop)
- scenario: Register a base target and a later overlay with the same ID. On a release sample over the overlay, a drag-state subscriber removes the overlay synchronously, for example to dismiss it as the pointer leaves its previous seam. With the controller's deferred scheduler the replacement sample is queued. The ID still exists, so release commits the removed overlay's offered intent even if the base is elsewhere or resolves a different intent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release checks ID presence without checking registration freshness
- confidence: sure

## Floating commits can ignore a destination refusal installed at transaction begin
- where: src/dnd/DragEngine/commit/tear.ts:26 (dropTear)
- scenario: A transaction.begin listener sets the destination's accepts config to false when the floatNode transaction opens. The last gesture acceptance ran before that event. floatNode revalidates store permissions and recomputes placement against the new config but does not enforce DnD accepts, so the tab still floats into the refusing destination.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: tear acceptance is outside the transaction's live preflight
- confidence: sure

## Structural drops skip live drop-policy checks inside their transactions
- where: src/dnd/DragEngine/commit/drop.ts:70 (commitDrop)
- scenario: A transaction.begin subscriber sets accepts false when an ordinary stackNodes or splitDrop transaction opens. The helper checks structural permissions and proceeds because config.accepts is a drag-only rule. The drop still creates the group despite the new refusal. The existing-stack dock branch in the same function rechecks this rule inside its transaction.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts, src/store/wrap.ts
- size: function
- cause: live DnD preflight exists only on the existing-stack dock path
- confidence: sure

## Acceptance retains the old pin of a sibling displaced by an arriving pin
- where: src/dnd/DragEngine/accept/prospective.ts:60 (prospectiveItems)
- scenario: A destination contains an auto-pruning group G at index 0 and B pinned at index 1. The only tab in G is also pinned in G. Append that tab to the destination. The move first pins the arriving tab at index 2, then pruning G leaves order [B, tab] with pins 0 and 1. The acceptance projection calculates that order and gives the tab pin 1, but B still advertises pin 1. A policy that requires distinct held slots rejects a valid drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projected pin metadata is rewritten only for the arriving node
- confidence: sure

## Acceptance reads discarded placement from a promoted survivor
- where: src/dnd/DragEngine/accept/prospective.ts:66 (prospectiveItems)
- scenario: Drag one of two tabs out of an auto-unsplitting group and into its grandparent. The remaining tab has its own placement priority or other custom key absent from the group's placement. The grandparent's acceptPolicy sees that key on the projected promoted tab. When unsplit commits, it clears the survivor's original placement and installs the group's placement, so a policy using that key can make the opposite decision from the actual post-drop layout.
- evidence: read
- severity: medium
- fix: src/drop-departure.ts
- size: function
- cause: shared departure projection merges survivor placement that unsplit replaces
- confidence: sure

## Absolute drop surfaces are clipped by ancestors that cannot clip them in CSS
- where: src/dnd/DragController.ts:130 (targetBounds)
- scenario: Put a position:absolute drop surface inside a static overflow:hidden wrapper, with the surface's positioned containing block outside that wrapper. Where the surface extends visibly past the wrapper, the controller still clips its hit rectangle to the wrapper. The user can see the surface there but drops do not reach it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow traversal accounts for fixed positioning only
- confidence: sure

## A release-time strategy error can escape the drop handler
- where: src/dnd/DragEngine/engine.ts:367 (drop)
- scenario: Release at a new point so the engine publishes a new accepted hover. A drag-state subscriber reacts by changing the destination config to one for which the strategy's canAccept throws, as strategies may for invalid geometry/configuration. The subsequent Gesture.release reruns acceptance outside the guarded sample, clears the drag and rethrows to the pointer handler. The same error during the preceding release sample is handled and traced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release-time acceptance executes outside the drag error boundary
- confidence: sure

## Existing-stack dock can throw after the move already committed
- where: src/dnd/DragEngine/commit/drop.ts:62 (commitDrop)
- scenario: An app synchronously routes a newly docked tab to a different stack from its node.moved listener, conditioned on arrival in the first stack. After dockNode returns, the outer transaction still calls setActiveChild on the first stack. The tab is no longer its child, so selection throws and the handler traces a drop failure after the move and float cleanup have already taken effect. Selecting should depend on the tab still belonging to the stack after the move.
- evidence: read
- severity: low
- fix:
- size: line
- cause: post-dock selection assumes membership survived synchronous move observers
- confidence: sure

## Hidden targets can block drops onto a visible surface underneath
- where: src/dnd/DragEngine/engine.ts:260 (sample)
- scenario: An inner target becomes hidden during a drag while its registration still supplies a rectangle, for example during a CSS visibility change that preserves geometry or while a headless host is catching up. It still wins the depth hit-test and then fails acceptance for being hidden. The overlapping visible outer target cannot receive the drop, even though the inner target is no longer eligible to claim the point.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: line
- cause: hit testing filters missing nodes but leaves hidden nodes in depth arbitration
- confidence: sure

## Files read

src/dnd/DragController.ts
src/dnd/DragEngine/accept/check.ts
src/dnd/DragEngine/accept/intent.ts
src/dnd/DragEngine/accept/prospective.ts
src/dnd/DragEngine/commit/drop.ts
src/dnd/DragEngine/commit/tear.ts
src/dnd/DragEngine/engine.ts
src/dnd/DragEngine/hover.ts

<!-- done: 11 findings, files read: 8 -->
