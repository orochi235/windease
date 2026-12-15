## A drop registration in another document masks the same target in the active document
- where: src/dnd/DragController.ts:347 (registerDropTarget)
- scenario: A direct controller consumer registers two elements for one target ID, one in the main document and one in an iframe. If the iframe registration came last, a drag started in the main document with its targetWindow cannot drop onto the local element. The merged target calls only the latest bounds callback, which returns null for the iframe, and never falls back to the local registration.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: document filtering happens after registration resolution
- confidence: sure

## An absolutely positioned drop target is clipped by ancestors it can escape
- where: src/dnd/DragController.ts:108 (targetBounds)
- scenario: An absolutely positioned panel uses an outer positioned ancestor as its containing block and sits inside a static overflow-hidden wrapper. The panel can render outside that wrapper, but the controller clips its bounds to the wrapper, so the visible portion cannot receive a drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow traversal only accounts for fixed-position escape
- confidence: sure

## A wrapping drop asks acceptance about a pane without the wrapper's sizing hints
- where: src/dnd/DragEngine/accept/prospective.ts:172 (projectedWrapItems)
- scenario: A host's acceptPolicy requires each pane to have a minimum width. A user splits or stacks onto a pane with hints.minSize.w already set. The projected wrapper carries the slot's placement but no hints, so the policy can refuse a drop whose actual wrapper would inherit that minimum width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper projection copies placement without inherited hints
- confidence: sure

## A redirected wrap projects its destination group as pruned even when the drop preserves it
- where: src/dnd/DragEngine/accept/prospective.ts:37 (prospectiveItems)
- scenario: A parent registers a split resolver that targets a child of a nested autoUnsplit strip. The source and onto pane already share that strip. Wrapping replaces the onto slot and leaves the nested destination in the outer parent's order, but the outer acceptPolicy is shown the survivor in place of the nested strip because departure was projected without a destination boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor policy projection lets departure run through the wrapper's parent
- confidence: sure

## A policy can see stale pin indexes after a projected prune
- where: src/dnd/DragEngine/accept/prospective.ts:60 (prospectiveItems)
- scenario: A destination has an autoPrune child containing the dragged pane, with two siblings pinned in the last two slots. Dropping the pane into that destination removes the emptied group. The projected order routes the pins around the removal, but the existing pinned siblings' placement bags still report the old slots, including a slot past the end. A policy inspecting those slots can reach a different decision than it would with the committed placements.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only the arriving pane gets its pin index rewritten
- confidence: sure

## An ordinary dock can ignore an acceptance rule changed at transaction start
- where: src/dnd/DragEngine/commit/drop.ts:124 (commitDrop)
- scenario: An application handles the store's synchronous transaction.begin event to make a tear-enabled stack stop accepting drops while saving. An insertion drop docking a floating pane passes acceptance, then dockNode opens its transaction, the listener sets accepts to false, and dockNode still transfers the pane. An existing-stack dock via the stack intent checks the policy again inside its transaction.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: plain dock commits without rechecking DnD policy inside the transaction
- confidence: sure

## A same-stack join projects a cleared grid cell that the commit retains
- where: src/dnd/DragEngine/accept/prospective.ts:79 (prospectiveItems)
- scenario: A stack already contains a pane at the end of its order that carries a grid cell from its initial placement. Dragging that pane onto a sibling tab resolves to a stack join. The policy sees the dragged pane without its cell, but stackNodes moves it to the index it already occupies without clearCell, and reorderInParent leaves the cell intact.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projection unconditionally removes the source cell for stack joins
- confidence: sure

## Docking onto an existing tab overrides a selection made by a move listener
- where: src/dnd/DragEngine/commit/drop.ts:62 (commitDrop)
- scenario: A host selects a particular tab in a synchronous node.moved listener, for example to keep a form tab foremost when a pane docks in the background. Dropping a floating pane onto an existing tab calls setActiveChild after the listener and replaces that selection. The ordinary stackNodes path preserves a selection changed during the move.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: the dock path applies selection unconditionally after moving
- confidence: sure

## Subpixel edge scrolling stalls in a row-reverse scroller
- where: src/dnd/DragController.ts:154 (scrollAxis)
- scenario: An LTR horizontal flex scroller uses row-reverse. As the pointer enters the left edge's scroll ramp, a small negative step rounds to zero at scrollLeft 0. The scroller can travel toward negative offsets, but the fallback assumes the zero-to-positive range, discards the fractional step, and stops scheduling frames for a stationary pointer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: horizontal scroll extent detection ignores reversed flex direction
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
