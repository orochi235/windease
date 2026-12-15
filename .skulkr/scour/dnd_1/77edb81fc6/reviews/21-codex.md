## Absolute-positioned drop targets can be clipped by an ancestor that does not clip their rendering
- where: src/dnd/DragController.ts:124 (targetBounds)
- scenario: An absolute drop target is positioned relative to an outer positioned element and extends beyond an intermediate static overflow-hidden wrapper. CSS lets it render outside that wrapper because its containing block is above the wrapper. Hit-testing clips it against the wrapper anyway, so visible parts cannot receive a drop.
- evidence: read
- severity: medium
- size: function
- cause: overflow clipping ignores the absolute containing block
- confidence: sure

## Edge scrolling can stall on a smooth scroller
- where: src/dnd/DragController.ts:157 (scrollAxis)
- scenario: A host styles its registered scroll box with scroll-behavior: smooth. Each scrollLeft or scrollTop assignment can start an animation without changing the offset immediately. The controller mistakes that for a rounded step and sends increasingly large assignments on subsequent frames, which restart the animation instead of applying a fixed edge-scroll step.
- evidence: read
- severity: medium
- size: function
- cause: scroll writes inherit smooth behavior
- confidence: likely

## Wrapper acceptance drops the sizing hints the actual group inherits
- where: src/dnd/DragEngine/accept/prospective.ts:172 (projectedWrapItems)
- scenario: Split or stack onto a pane with preferredSize or minSize in a custom layout whose canAccept checks pane dimensions. The replacement item has only an ID and placement, so the check can admit or refuse the wrong drop. Both store wrap operations pass the onto-pane's replacement sizing hints into the actual group.
- evidence: read
- severity: medium
- size: function
- cause: incomplete wrapper layout item
- confidence: sure

## A redirected drop can bypass the hovered container's hard rejection rules
- where: src/dnd/DragEngine/accept/check.ts:41 (checkAccept)
- scenario: A target configured with accepts: false supplies a split intent naming a child of an unlocked nested container. Acceptance checks the nested container's configuration, and consults only the hovered container's optional callback. The drop commits from a surface configured to reject every drop.
- evidence: read
- severity: medium
- size: function
- cause: redirect discards the hovered container's hard rules
- confidence: sure

## A split can commit after the destination starts refusing drops
- where: src/dnd/DragEngine/commit/drop.ts:78 (commitDrop)
- scenario: A synchronous transaction.begin listener handling splitDrop updates the destination to accepts: false, for example when switching the workspace into a mode that disallows drops. The release checks ran before the transaction started. The split helper rechecks destination identity and store permissions, but never rechecks the drag-only rejection rule, so it still inserts a wrapper.
- evidence: read
- severity: medium
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: split preflight runs outside the mutation transaction
- confidence: sure

## Prospective acceptance reports stale pin positions after pruning
- where: src/dnd/DragEngine/accept/prospective.ts:77 (prospectiveItems)
- scenario: Drop a sole child out of an auto-pruning subgroup into its grandparent, which also holds a sibling pinned at the last slot. Insert before that pin and let the subgroup prune. When the pin shifts or clamps during removal, the prospective list has the settled order but the incumbent's placement.pinned still holds its old slot. A policy that inspects pin positions evaluates a different layout item from the committed one.
- evidence: read
- severity: low
- size: function
- cause: only the arrival's pin is rewritten in the projection
- confidence: sure

## Docking onto a tab can overwrite the host's explicit tab selection
- where: src/dnd/DragEngine/commit/drop.ts:62 (commitDrop)
- scenario: Dock a floating pane onto an existing tab while a node.moved listener selects a different tab in the destination stack. This path unconditionally sets the incoming pane active after the move. The equivalent non-floating stack operation preserves a selection changed during node.moved.
- evidence: read
- severity: medium
- size: function
- cause: unconditional selection after docking
- confidence: sure

## Replacing a drag-state subscription during notification can hang the drag
- where: src/dnd/DragEngine/engine.ts:397 (emit)
- scenario: An imperative host uses a one-shot listener that unsubscribes itself and re-arms the same callback for the next drag-state change. The live Set visits the newly added entry during the current emission. Each invocation adds another entry for the iterator to visit, so begin, hover, or teardown never returns.
- evidence: read
- severity: medium
- size: function
- cause: notification iterates a mutable listener set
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

<!-- done: 8 findings, files read: 8 -->
