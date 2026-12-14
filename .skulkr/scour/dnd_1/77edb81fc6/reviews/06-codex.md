## Controlled moves can pass acceptance as docks and then lose dock cleanup
- where: src/dnd/DragEngine/commit/drop.ts:99 (commitDrop)
- scenario: Tear a tab into a floating workspace, then drop it via a normal insertion into a tear-enabled stack with controlled child order. Acceptance projects removal of floating placement and restoration of preferredSize. On release commitControlled only supplies child-order changes, so a host applying those changes with moveNode leaves the floating placement and tear size on the tab. The host callback receives no dock information.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/controlledOrder.ts
- size: design
- cause: controlled order intercepts the dock after dock-specific acceptance
- confidence: sure

## Docking onto a tab can dissolve the destination before the active-tab write
- where: src/dnd/DragEngine/commit/drop.ts:55 (commitDrop)
- scenario: A nested tear-enabled stack has autoUnsplit and one tab, an auto-pruning floating container with one child. Drop that child onto the tab with a stack intent. The docking branch moves it into the stack. The emptied floating container prunes, and the stack then unsplits its sole remaining child into the grandparent. setActiveChild throws because the stack is gone. The transaction has already moved the child and removed both groups. The ordinary stackNodes branch validates this case before moving.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/intent.ts, src/store/wrap.ts
- size: function
- cause: docking onto a tab bypasses the existing stack coalescence preflight
- confidence: sure

## A policy sees a source pin that the destination drops or rewrites
- where: src/dnd/DragEngine/accept/prospective.ts:47 (prospectiveItems)
- scenario: Drag a pane pinned in its current parent into a target with allowsPinning false. An acceptPolicy that admits only prospective items without pins rejects the drop even though the committed destination would clear the source pin. With pinning enabled, the policy can instead receive the old index when the store would rewrite it to the landing index.
- evidence: read
- severity: low
- size: function
- cause: projected order preserves pins but projected placement still holds the old pin
- confidence: sure

## Adding an inner drop target leaves the outer hover active until the pointer moves
- where: src/dnd/DragEngine/engine.ts:99 (addDropTarget)
- scenario: Hold a drag over an outer container while the host mounts a drop target inside it under the stationary pointer. The outer hover and preview persist because registration only queues a sample when the new ID is already hovered. Releasing without moving then drops into the inner target because release hit-tests again.
- evidence: read
- severity: medium
- size: line
- cause: registering a target only invalidates a hover on that same ID
- confidence: sure

## Registering a policy layer can restore hit bounds outside a scroll viewport
- where: src/dnd/DragController.ts:179 (registerDropTarget)
- scenario: Use a scrolling Container and add useDropTarget on the same element and ID to override only acceptance. When the policy registration is later, its bounds callback measures the entire content element without clipping because it has no scrollEl. The merged target still inherits scrolling from the Container, but a drag past the scroller can be accepted over invisible content.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: layered registrations replace geometry while inheriting the scroll wrapper
- confidence: sure

## A scrollable target accepts drops on its scrollbar or border
- where: src/dnd/DragController.ts:68 (targetBounds)
- scenario: Place a long drop target inside a bordered overflow:auto wrapper with a visible vertical scrollbar. The clamp uses the wrapper's border box, so a pointer over the scrollbar or border can still be inside the target's measured bounds and arm a drop. The clip should use the scrollport.
- evidence: read
- severity: low
- size: function
- cause: scroll viewport measured with the border box
- confidence: sure

## Tearing into a self-scrolling target places the tab at the wrong content coordinates
- where: src/dnd/DragEngine/commit/tear.ts:43 (tearInputAt)
- scenario: Register a desktop drop target whose element is also scrollEl. Scroll down 150 pixels, then tear a tab at 40 pixels below the target's top edge. The engine writes y=40, so the new child is above the visible drop point. The scroll offset must be included to land at content y=190.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/types.ts
- size: function
- cause: viewport coordinates are converted without the target's own scroll offset
- confidence: sure

## Tear acceptance lays out the entire source stack on each pointer sample
- where: src/dnd/DragEngine/accept/check.ts:63 (checkAccept)
- scenario: Tear from a stack with many tabs and no tearSize into an ancestor desktop containing only the stack. Every hover over the desktop lays out all source tabs and builds their channels even though the prospective desktop list has only two items. This also happens when the desktop has accepts: false, because that gate runs after projection.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: acceptance derives tear sizing by running a full source layout
- confidence: sure

## Stack-on-child hover accepts a move the store rejects because it would dissolve the stack
- where: src/dnd/DragEngine/accept/intent.ts:35 (checkIntent)
- scenario: An auto-unsplitting nested stack has one tab, an auto-pruning group containing one pane. Drag that pane onto the group as a stack intent. The intent is treated as a non-wrap and passes acceptance, but stackNodes throws stack-coalesces-target when the user releases with ordinary unlocked nodes.
- evidence: read
- severity: low
- fix: src/store/wrap.ts
- size: function
- cause: non-wrap stack acceptance skips the store's coalescence check
- confidence: sure

## Creating a tear-enabled stack leaves the dragged tab's floating placement and size in place
- where: src/dnd/DragEngine/commit/drop.ts:63 (commitDrop)
- scenario: Tear a tab into a desktop, then stack it onto a sibling window with DragProvider stackConfig set to { tear: 'float' }. The resulting stack is tear-enabled, but the wrapping branch calls stackNodes instead of doing docking cleanup. The dragged tab keeps desktop coordinates and its tear-imposed preferredSize and sizeRecord, whereas dropping that same pane into an existing tear-enabled stack restores those fields.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/store/wrap.ts, src/tear.ts
- size: design
- cause: wrap path only does a structural move and skips floating-source cleanup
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

<!-- done: 10 findings, files read: 8 -->
