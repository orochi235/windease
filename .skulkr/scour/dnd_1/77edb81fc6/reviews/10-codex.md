## A layered drop target can lose its scroll clipping while its scroll handler remains active
- where: src/dnd/DragController.ts:216 (registerDropTarget)
- scenario: A container registers a scrolling target, and a host registers the same target again on a descendant element to customize acceptance. The effective target inherits edge scrolling from the first registration, but its hit bounds ignore that scroller because the registrations use different elements. The sliver of the descendant clipped by the viewport can still accept drops over adjacent UI.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: scroll clipping and scroll handling inherit from different layers
- confidence: sure

## A controlled hover surface blocks drops that change only a nested stack
- where: src/dnd/DragEngine/accept/intent.ts:64 (checkIntent)
- scenario: A controlled outer container holds an uncontrolled stack. Its drop resolver returns a stack intent onto a tab in the nested stack for a panel dragged from another root. The first intent check tests the outer container's order control and refuses. The commit would append only to the nested stack, leaving the outer child order exactly as declared.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: order ownership checked against the hover surface before resolving the destination
- confidence: sure

## Acceptance uses a group that will dissolve in place of its surviving child
- where: src/dnd/DragEngine/accept/prospective.ts:45 (prospectiveItems)
- scenario: A two-tab group created by stacking two panels sits in a root strip. Drag one tab into the root, leaving a hidden tab in the group. The root's visible-capacity check counts the visible group plus the incoming tab. The move would auto-unsplit the group, leaving only the incoming tab visible, so a root with accepts.max set to 1 wrongly refuses this drop. With a visible survivor, policies similarly see the group's ID and hints in place of the lifted tab's.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: departure projection handles empty-group pruning only
- confidence: sure

## An insert dock out of a controlled desktop omits floating cleanup
- where: src/dnd/DragEngine/commit/drop.ts:100 (commitDrop)
- scenario: A host uses floatNode to place a tab onto a desktop whose order it controls. Drag that floating panel into an uncontrolled tear-enabled stack using an insertion seam. Acceptance projects a dock that removes desktop placement and restores the previous size. The commit calls the source's order callback and returns without docking. Applying the callback's move leaves the desktop placement and the temporary preferred size on the tab, since the order-change payload carries only the order and cell-clearing information.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/controlledOrder.ts
- size: design
- cause: source-side order control suppresses a projected dock
- confidence: sure

## A lock set when a tear transaction begins leaves a partially floated tab
- where: src/dnd/DragEngine/commit/tear.ts:24 (dropTear)
- scenario: A host listens for transaction.begin and sets lock.accept on the floating destination when the floatNode transaction starts. The tear passed the earlier permission check. The transaction writes the source's new preferred size and floating placement and can write the destination's state before moveNode checks the new lock and throws. The drag ends with the tab still in the stack and those writes still applied.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: float preflight runs before the transaction's synchronous begin listeners
- confidence: sure

## Acceptance reports the wrong order after pruning shifts a pinned sibling
- where: src/dnd/DragEngine/accept/prospective.ts:41 (prospectiveItems)
- scenario: The destination's order is [G, A, B], B is pinned at index 2, and G is an auto-pruning group containing only the dragged panel D. An insert at the front first routes around B, producing [D, G, B, A]. Acceptance simply skips G and reports [D, B, A]. The store removes G and restores B to its pinned slot, producing [D, A, B]. An order-sensitive acceptance policy can refuse the order it would actually receive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the projected removal skips the store's pin settlement
- confidence: sure

## A target replaced during the release sample can commit its old seam
- where: src/dnd/DragEngine/engine.ts:335 (drop)
- scenario: With the controller's deferred frame scheduler, a drag-state subscriber replaces the currently hovered registration with a same-ID registration when it receives the release sample. The replacement changes the seam from the first slot to the last. Replacement schedules a new sample, but drop releases the old candidate immediately because the ID is still registered. The permission check uses the replacement's current policy with the old seam, so the panel can land in the first slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release checks target identity by ID without checking its registration revision
- confidence: sure

## A drop target inside a shadow root can lose to an enclosing target
- where: src/dnd/DragController.ts:106 (ancestorDepth)
- scenario: A host registers a regular outer drop surface and another surface at the top level of a nested web component's shadow root. Both contain the cursor and both accept. The inner surface's depth stops at the shadow root because parentElement is null there. The outer surface can therefore outrank it and take the drop even when the cursor is over the inner surface.
- evidence: read
- severity: low
- fix:
- size: function
- cause: depth traversal stops at shadow boundaries
- confidence: sure

## Cached tear sizing still scans the source tab list on each pointer sample
- where: src/dnd/DragEngine/commit/tear.ts:104 (tearSizeReader)
- scenario: Hover the floating ancestor of a large stack without a fixed tearSize. Even if that ancestor has only one child and the stack and its geometry stay unchanged, every acceptance sample reconstructs and filters the stack's full child list, then compares the visible children with the cached list. The first sample also runs the source strategy's full layout. The acceptance work therefore grows with the source tab count independently of the destination item count.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/accept/check.ts
- size: design
- cause: expensive source geometry and cache validation run inside destination acceptance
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

<!-- done: 9 findings, files read: 8 -->
