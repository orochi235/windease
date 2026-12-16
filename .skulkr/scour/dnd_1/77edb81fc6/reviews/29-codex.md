## Creating a stack commits stale docking metadata after transaction.begin
- where: src/dnd/DragEngine/commit/drop.ts:82 (commitDrop)
- scenario: Drop a tiled child of floatingStrategy(stripStrategy) onto a pane to create a stack with stackConfig.tear set to 'float'. In a stackDrop transaction.begin listener, set the source's placement.floating to true. The live admission check sees a floating source and projects docking cleanup, but dropStack keeps the undefined source strategy captured before the listener. The new tab carries the floating placement and skips source-state release. The existing-stack branch resolves docking again inside its transaction.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/dnd/structuralDrop.ts
- size: function
- cause: new-stack docking plan captured before live admission
- confidence: sure

## Vertical-writing scrollers can keep requesting frames at their horizontal limit
- where: src/dnd/DragController.ts:189 (scrollAxis)
- scenario: Register a horizontally overflowing scroll box with writing-mode vertical-rl and direction ltr, then hold the drag at its right edge with scrollLeft already zero. Its horizontal scroll range extends toward negative offsets. Each positive step leaves scrollLeft at zero, but the room calculation treats the positive range as available and the engine schedules another frame. Scrolling should stop at this edge, allowing any enclosing scroller to take over.
- evidence: read
- severity: low
- size: function
- cause: scroll range sign ignores writing mode
- confidence: likely

## Drop hit bounds exclude the visible extension of overflow clips
- where: src/dnd/DragController.ts:150 (targetBounds)
- scenario: Inside an overflow: clip wrapper with overflow-clip-margin: 12px, extend a drop target 8px beyond the wrapper's padding edge. Moving or releasing over that visible extension fails to hit the target because the controller cuts its bounds back to the client viewport. The extension is part of the painted drop surface.
- evidence: read
- severity: low
- size: function
- cause: overflow clip edge treated as the client viewport
- confidence: sure

## A saved collapse acceptance callback switches to a later drag's source
- where: src/dnd/DragEngine/engine.ts:267 (tryBegin)
- scenario: Save collapseDrag() while dragging a panel toward a target whose accepts.kinds admits panels. Cancel, begin dragging a tool and hover that same target. Calling the saved object's accepts(targetId) now returns false for the tool even though its ids still name the panel. The same callback answers for the panel again if the tool leaves the target.
- evidence: read
- severity: medium
- size: function
- cause: saved callback uses the current gesture's candidate and source
- confidence: sure

## A tear or cell drop can destroy the destination and lose the placement it offered
- where: src/dnd/DragEngine/accept/check.ts:53 (checkAccept)
- scenario: Put one tab in an autoPrune stack that is the sole child of a nested autoUnsplit desktop container. Tear the tab onto that desktop. Admission projects the tab at the cursor in the desktop, but the move prunes the empty stack and unsplits the desktop, promoting the tab into the grandparent and replacing its floating placement with the desktop's old slot. The equivalent cell drop into an autoUnsplit grid loses the chosen cell. These placement-specific offers should be refused when departure will dissolve the destination.
- evidence: read
- severity: medium
- size: function
- cause: placement-specific admission ignores projected destination dissolution
- confidence: sure

## Scrolling a shadow viewport leaves hover stale for a slotted target
- where: src/dnd/DragController.ts:606 (bindWindowScroll)
- scenario: Register a light-DOM target projected through a slot inside a shadow root's scrolling wrapper. Leave scrollEl unset to use the normal ancestor clipping. While the pointer is stationary over the target, wheel-scroll the wrapper until the target moves away. Bounds calculation follows the slot into the shadow tree, but the scroll listener starts from the target's light-DOM root and never subscribes to the shadow root. The wrapper's scroll event stays in that shadow root and the hover highlight and preview remain stale until the next pointer sample.
- evidence: read
- severity: low
- size: function
- cause: scroll observation follows tree roots instead of composed ancestry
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

<!-- done: 6 findings, files read: 8 -->
