## Hovered-target acceptance overrides lose their affirmative verdict on redirected drops
- where: src/dnd/DragEngine/accept/check.ts:104 (checkAccept)
- scenario: Register a drop surface whose resolver returns a split onto a child of another container, and whose acceptPolicy returns true. The actual destination's canAccept returns false, with no destination policy registered. The hovered policy is consulted but its true is discarded, so the drop rejects despite the registration's documented strategy override.
- evidence: read
- severity: medium
- size: function
- cause: redirected policy verdict used only as a veto
- confidence: sure

## Same-parent wraps skip the destination strategy's acceptance check
- where: src/dnd/DragEngine/accept/check.ts:185 (checkTargetPolicy)
- scenario: Use a custom layout strategy that requires at least two children. Split one of two sibling panes onto the other. The prospective child list contains just the new wrapper's placeholder, which the strategy would reject. Because the source is already a child, the engine skips canAccept as it would for a pure reorder and commits the one-child layout.
- evidence: read
- severity: medium
- size: line
- cause: same-parent shortcut also covers structural intents
- confidence: sure

## A nested destination's hard acceptance rule runs after the hovered policy
- where: src/dnd/DragEngine/accept/check.ts:98 (checkAccept)
- scenario: An outer target resolves a stack intent into an inner stack configured with accepts: false. The outer acceptPolicy still runs on every hover sample before the inner configuration rejects the drop. The documented policy order short-circuits callbacks on a hard rejection, including callbacks that record whether a drop reached application policy.
- evidence: read
- severity: low
- size: function
- cause: redirected policy runs before destination config validation
- confidence: sure

## The split can commit before its incoming wrapper ID is found to be occupied
- where: src/dnd/DragEngine/commit/drop.ts:72 (commitDrop)
- scenario: Use drop.wrap and a host ID maker. A transaction.begin listener for splitDrop registers a node using the proposed incoming wrapper ID after the preflight collision check. splitInto still succeeds with its separate ID, then wrapping the incoming pane throws on the duplicate. The split remains in the store even though the requested wrapped split could have been refused before either write.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: line
- cause: wrapper ID validation precedes synchronous transaction observers
- confidence: sure

## Docking can apply the old floating strategy after a transaction listener changes the source
- where: src/dnd/DragEngine/commit/drop.ts:58 (commitDrop)
- scenario: Dock a desktop pane onto a tab in an existing tear-enabled stack. A dockStack transaction.begin listener changes the source parent's strategy from desktop to floating. The recheck sees that it still has a float hook, then passes the original desktop strategy to dockNode. Docking uses the old strategy's cleanup keys and release hook against the new strategy's placement and state.
- evidence: read
- severity: medium
- size: function
- cause: revalidated strategy discarded in favor of captured strategy
- confidence: sure

## Tear sizing omits the collapse input used by the layout host
- where: src/dnd/DragEngine/commit/tear.ts:124 (tearSizeReader)
- scenario: Register a custom stack strategy under the stack strategy ID that honors LayoutItem.collapse. Tear a tab that is an empty container held at a fixed extent by the collapse policy. The host supplies that extent through childToLayoutItem, while tear sizing builds items without it and can float the tab at the wrong size.
- evidence: read
- severity: low
- size: function
- cause: tear layout bypasses the normal container projection
- confidence: sure

## A surviving drop registration retains an unmounted inherited scroller
- where: src/dnd/DragController.ts:325 (registerDropTarget)
- scenario: Register one layer with a scroller and another for the same node on a target it contains. Edge-scroll once through the top registration, then unregister the scroller layer and detach its scroller while keeping the top registration. The surviving closure retains lastScroll for the detached element. With no replacement scroller, its scroll callback is never reached to clear the reference.
- evidence: read
- severity: low
- size: function
- cause: cached scroll element invalidated only on a later scroll step
- confidence: sure

## A hidden source can still be moved at release
- where: src/dnd/DragEngine/accept/check.ts:26 (checkAccept)
- scenario: Begin dragging a visible panel, then hide it with store.hideNode during the gesture while it remains registered, such as a host hiding a pane on a keyboard shortcut. Releasing over another container still moves the hidden panel because the source membership and locks pass, while the prospective list omits it as invisible. The gesture can silently reparent a panel the user can no longer drag.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: source lifecycle ignored during drag validation
- confidence: sure

## Controlling child order disables cell-only moves within a grid
- where: src/dnd/DragEngine/accept/check.ts:34 (checkAccept)
- scenario: A controlled grid already contains the dragged tile. Drop it on another vacant cell in the same grid. Acceptance rejects it under the order control, although commitDrop's same-parent cell branch only patches placement.cell and leaves childOrder untouched. The concern about a deferred host move clearing the cell applies to a cross-parent move.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts
- size: function
- cause: cell placement treated as a structural change on both paths
- confidence: sure

## Auto-prune can mutate a controlled ancestor's child order without notifying its owner
- where: src/dnd/DragEngine/commit/drop.ts:110 (commitDrop)
- scenario: A host controls a parent holding an uncontrolled autoPrune group. Drag the group's only panel to an unrelated uncontrolled container. commitControlled only looks up the panel's immediate source and destination. The subsequent move unregisters the empty group and changes the controlled ancestor's order without calling its owner.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/controlledOrder.ts
- size: design
- cause: control lookup ignores structural departure side effects
- confidence: sure

## Acceptance sees the old page assignment on cross-container drops
- where: src/dnd/DragEngine/accept/prospective.ts:79 (prospectiveItems)
- scenario: Drag a pane with placement.page 0 into an attached assigned pager showing page 1. An acceptPolicy checking the incoming pane's projected page sees 0, because the projection carries its old placement. The pager's land hook assigns it to page 1 at commit. A policy allowing arrivals on page 1 can reject an otherwise valid drop based on the old container's page.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: design
- cause: acceptance projection does not account for landing placement
- confidence: sure

## An existing-stack dock can proceed after the destination's arrange lock is set
- where: src/dnd/DragEngine/commit/drop.ts:57 (commitDrop)
- scenario: Drop a floating pane as a stack intent onto a tab in an unlocked tear-enabled stack. A dockStack transaction.begin listener sets lock.arrange on the stack before the first write. stackDestinationGuard checks identity and survival, while dockNode's ordinary move and setActiveChild do not enforce arrange. The stack drop therefore succeeds under a lock that checkIntent would reject.
- evidence: read
- severity: medium
- size: line
- cause: transactional recheck omits the structural drop's arrange guard
- confidence: sure

## Changes to order control leave a stationary drag's hover stale
- where: src/dnd/DragEngine/engine.ts:147 (registerOrderControl)
- scenario: Hover an accepted split seam while the host switches the destination to controlled child order. The registration updates the registry but does not resample, so the accepted split preview stays visible until the pointer moves. Release recomputes acceptance and rejects the drop. Removing the control can likewise leave the corresponding rejected preview on screen.
- evidence: read
- severity: low
- size: line
- cause: order-control registration changes do not invalidate hover
- confidence: sure

## Tear hover repeatedly scans the source stack even when the destination has one item
- where: src/dnd/DragEngine/commit/tear.ts:105 (tearSizeReader)
- scenario: A desktop with a single stack contains many tabs. Drag one tab over the desktop. On every pointer frame, tear admission copies and filters the entire source child list, reads each requested measurement, and compares the arrays before using the cached body size. The destination acceptance list still has only the stack and incoming tab. Thus the per-frame acceptance work grows with all source tabs independently of the destination item count, even with unchanged geometry and measurements.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: tear-size cache validates by rescanning the source stack on every hover
- confidence: sure

## A release-time resolver exception escapes through the pointerup handler
- where: src/dnd/DragEngine/engine.ts:348 (drop)
- scenario: A custom getDropIntent resolver throws when the target's host invalidates its geometry between the last pointermove and pointerup. A pointermove through that same resolver would cancel and trace the failure. The release re-sample cancels and rethrows, so DragController's window pointerup callback surfaces an uncaught exception from a refused drop.
- evidence: read
- severity: low
- size: line
- cause: inconsistent error handling for hover and release sampling
- confidence: sure

## Tear metadata can survive a move veto raised by a placement listener
- where: src/dnd/DragEngine/commit/tear.ts:26 (dropTear)
- scenario: Tear a tab with a configured tearSize into its floating ancestor. A synchronous node.placementChanged listener responds to the new floating placement by setting lock.move on the tab. floatNode has already written preferredSize and floating metadata when its final moveNode checks the new lock and throws. The tab remains in its original stack with floating metadata and a changed size. Catching the refusal at dropTear leaves those writes in the store.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: observable metadata writes precede the lock-checked move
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

<!-- done: 16 findings, files read: 8 -->
