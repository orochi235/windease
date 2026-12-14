## Scrolling a tear destination shifts the drop point
- where: src/dnd/DragController.ts:179 (registerDropTarget)
- scenario: A floating ancestor's content element starts 100 px above its scroll viewport after scrolling down. The registered bounds clip the origin to the viewport's top. Tearing a tab 20 px below that top writes y=20 into the content's layout rather than y=120, so the detached tab appears away from the cursor.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/types.ts, src/dnd/DragEngine/commit/tear.ts
- size: design
- cause: clipped hit bounds reused as layout geometry
- confidence: sure

## Replacing the current target layer leaves a stale hover
- where: src/dnd/DragEngine/engine.ts:94 (addDropTarget)
- scenario: While the pointer is stationary over an accepted layered target, remove the top registration or add one whose bounds or policy refuse that point. The previous hover remains armed and visible until a new sample or release. The controller can even stamp the previous verdict onto the newly exposed element.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: resampling only when the last registration disappears
- confidence: sure

## A split can show as accepted when it would dissolve the pane being split
- where: src/dnd/DragEngine/accept/intent.ts:34 (checkIntent)
- scenario: Drag a tab out of a two-tab auto-unsplitting stack onto the edge of that same stack in a split-enabled parent. The stack body can cede to the enclosing split. The hover is accepted, but splitInto refuses because removing the tab would dissolve its source stack during the wrap. Releasing changes nothing and gives no rejection indication.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: design
- cause: store wrap preflight omitted from hover validation
- confidence: sure

## A same-grid insertion asks the policy about the old cell
- where: src/dnd/DragEngine/accept/prospective.ts:33 (prospectiveItems)
- scenario: Reorder a grid child with an explicit cell using an ordinary insertion seam. An acceptPolicy that requires the source to hold an explicit cell approves because the projected child still has its old cell. The commit passes clearCell and the accepted child loses the property the policy required.
- evidence: read
- severity: medium
- size: line
- cause: cell removal projected only for arrivals
- confidence: sure

## Acceptance sees arrivals appended even when they will be inserted at the front
- where: src/dnd/DragEngine/accept/prospective.ts:60 (prospectiveItems)
- scenario: A destination acceptPolicy reserves the first position for a designated leading child by checking items[0]. Insert a new pane before it. The policy sees the old first child followed by the arrival at the end, approves, and the commit displaces the designated leader.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: insertion seam discarded before building prospective items
- confidence: sure

## A hidden dragged node is counted as visible at another destination
- where: src/dnd/DragEngine/accept/prospective.ts:40 (prospectiveItems)
- scenario: Begin dragging a visible panel, then hide it through the store while the gesture remains active. Hover a destination with one visible child and accepts.max of one. The capacity check counts the source as a second visible child even though moving it preserves its hidden lifecycle and the destination would still have one visible child.
- evidence: read
- severity: low
- size: line
- cause: visibility filter applies only to existing destination children
- confidence: sure

## A controlled stack accepts a docking drop that only moves the tab
- where: src/dnd/DragEngine/commit/drop.ts:100 (commitDrop)
- scenario: Float a tab from a tear-enabled stack, then drag it back to that stack after its host registers child-order control. The ordinary seam drop is accepted and provides only an order callback. A host that commits that move leaves the floating placement and recorded size on the tab and the floating parent's state still holds its position. An equivalent stack-intent drop refuses the controlled destination.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: ordinary dock treated as an order-only controlled move
- confidence: sure

## A tear's capacity check calls the float hook with different geometry and items
- where: src/dnd/DragEngine/accept/prospective.ts:51 (prospectiveItems)
- scenario: A custom float hook uses the cursor and container size to choose a placement flag that canAccept distinguishes, such as whether an item landed in the left or right region of a workspace. Hovering the right region passes the hook a zero point and omits the layout size and sibling items. The policy answers for the left region, while release would write the right region's placement.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts, src/dnd/DragEngine/commit/tear.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: dummy float inputs used for acceptance
- confidence: sure

## A cell drop can write the new cell in the wrong parent under throttling
- where: src/dnd/DragEngine/commit/drop.ts:89 (commitDrop)
- scenario: Start dragging a grid child in A. Host code moves it to B during the drag, but the store's notifyMs window still publishes A. Drop it into a free cell in A before that window flushes. Acceptance reads the live parent B, while commit sees the old parent A and skips the move. It patches the cell on the child in B.
- evidence: read
- severity: medium
- size: line
- cause: published parent used to decide whether to mutate membership
- confidence: sure

## An unpublished registration can collide with a generated group ID
- where: src/dnd/DragEngine/commit/drop.ts:27 (createIdMaker)
- scenario: With store throttling enabled and the old tree published, register a node named stack-1 and perform the first wrapping stack drop before the notification window ends. The allocator returns stack-1 because the registration is unpublished. The store's duplicate-ID preflight rejects an otherwise valid drop.
- evidence: read
- severity: medium
- size: line
- cause: ID allocator checks published nodes instead of live nodes
- confidence: sure

## A cell arrival runs the destination's land hook before its cell exists
- where: src/dnd/DragEngine/commit/drop.ts:89 (commitDrop)
- scenario: A custom grid strategy records a child's arrival cell in its land hook by reading the arriving child's placement. Drop a child from another container into cell (2, 1). ContainerHost calls land at the end of moveNode, after the old cell has been cleared and before the new cell is patched. The hook records a missing cell, and the subsequent placement patch never runs it again.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: design
- cause: cell placement is applied after move completion
- confidence: sure

## Tearing into a desktop can ignore the stack's configured tear size
- where: src/dnd/DragEngine/commit/tear.ts:31 (dropTear)
- scenario: Tear a tab with placement.size of 120 by 90 from a stack whose tearSize is 300 by 200 into its desktop ancestor. The engine passes 300 by 200 as preferredSize, but the old placement size survives the move and desktop lays out a 120 by 90 window.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/layout/desktop/strategy.ts
- size: design
- cause: tear size written to a hint below the carried placement size
- confidence: sure

## A custom float placement can change the tab's size hint even when the tear fails
- where: src/dnd/DragEngine/commit/tear.ts:31 (dropTear)
- scenario: A resizable custom floating strategy writes placement.size from the drop geometry. Tear a tab with lock.resize and a stack tearSize into that strategy. The tear is armed and floatNode updates preferredSize first. Its placement patch then throws LockedError, which dropTear catches, leaving the tab in the stack with a changed hint and no size record to restore it.
- evidence: read
- severity: medium
- fix: src/tear.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: float placement lock validation occurs after the first mutation
- confidence: sure

## A release without coordinates can miss a target that appeared under the last sample
- where: src/dnd/DragEngine/engine.ts:283 (drop)
- scenario: A headless host samples a point outside every current target, mounts a target covering that point, then calls drop() without another pointermove. The engine has the cursor and a live target but skips the release hit-test because the last sample had no hover. Passing the same coordinates explicitly commits the drop.
- evidence: read
- severity: low
- size: function
- cause: release resampling depends on an earlier hit
- confidence: sure

## Reusing an intent object can silently change the published hover
- where: src/dnd/DragEngine/hover.ts:48 (withHover)
- scenario: A headless cell target reuses a mutable cell intent. After a layout change under a stationary cursor it updates the object's cell coordinates and samples the same point. The old hover shares that object, so equality short-circuits and subscribers render no update even though a release now uses the new cell.
- evidence: read
- severity: low
- fix: src/dnd/DragEngine/engine.ts
- size: function
- cause: published hover aliases mutable callback output
- confidence: sure

## Dock acceptance sees floating fields that the commit removes
- where: src/dnd/DragEngine/accept/prospective.ts:41 (prospectiveItems)
- scenario: Drop a floated tab onto a tear-enabled stack whose acceptPolicy refuses floating children so that its own layout only gets docked tabs. The policy receives floating: true and refuses. The ordinary drop's dockNode would have removed that field before the tab became part of the final layout.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/commit/drop.ts, src/tear.ts
- size: design
- cause: acceptance projects a dock as an ordinary arrival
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
