## Changing a target registration during the release sample can commit its old intent
- where: src/dnd/DragEngine/engine.ts:354 (drop)
- scenario: Use DragController's deferred scheduler. A release at a new point publishes a final hover, and a drag-state subscriber replaces that target's registration for the same ID, changing its resolver from insert to reject. The change queues a resample. The release still sees the ID in the registry and commits the old insert before the queued sample runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release validates the registered ID but never checks that the sampled registration is still current
- confidence: sure

## Nested structural drops bypass the hovered target's hard acceptance rules
- where: src/dnd/DragEngine/accept/check.ts:40 (checkAccept)
- scenario: An outer registered target uses a custom resolver to stack onto a tab in a nested stack. Set `accepts: false` on the outer target, leaving the nested stack open. An ordinary insert onto the outer target is refused, while the structural drop through that same registration succeeds. The redirection also bypasses the outer target's `lock.accept`, even though its acceptPolicy still participates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the hard-rule checks run only after replacing the hovered ID with the destination ID
- confidence: likely

## An existing-stack drop calls the new-stack ID factory
- where: src/dnd/DragEngine/commit/drop.ts:68 (commitDrop)
- scenario: Supply a sequential makeStackId for IDs persisted by the host. Drop onto a tab in an existing stack and then make a new stack. The first drop burns an ID and the first new stack gets the second ID. The factory is documented as providing IDs for groups a drop creates.
- evidence: read
- severity: low
- fix: src/dnd/structuralDrop.ts
- size: function
- cause: the wrapper ID is allocated before the existing-stack path is selected
- confidence: sure

## Autoscroll can scroll a target in a different document
- where: src/dnd/DragController.ts:323 (registerDropTarget)
- scenario: A host registers a child drop target in the drag's window and portals its store parent into another same-origin window with a scroller. Hover the child near the corresponding edge of that scroller. The parent's hit bounds reject the foreign document, but ancestor autoscroll reads its unguarded scroll bounds and scrolls it using coordinates from the grip's window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the document guard covers hit geometry only
- confidence: sure

## Fractional autoscroll travel carries over to the next drag
- where: src/dnd/DragController.ts:336 (registerDropTarget)
- scenario: On a scroller that rounds assignments to whole pixels, move into the edge ramp far enough to accumulate a subpixel step, then release or cancel before the next frame. Start another drag against the same registered scroller. Its first step in the same direction adds the previous drag's remainder and can scroll one pixel where a fresh step would round to zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll remainders live for the element registration and survive gesture teardown
- confidence: sure

## Dropping into a group that dissolves bypasses its grandparent's order control
- where: src/dnd/DragEngine/accept/check.ts:48 (checkAccept)
- scenario: A controlled root contains an autoUnsplit group T, whose sole child is an autoPrune group G containing one tab. Drag the tab from G onto T. The departure check permits the removal of G because T is the destination. In the actual move, G prunes and T now coalesces with the dropped tab as its only child. The root's child order changes from T to the tab without its order-control callback.
- evidence: read
- severity: medium
- fix: src/dnd/controlledOrder.ts
- size: function
- cause: the departure check does not account for the destination dissolving after the arrival
- confidence: sure

## A tear can commit a different cursor than the acceptance check saw
- where: src/dnd/DragEngine/engine.ts:372 (commitDrop)
- scenario: A drag-state subscriber rounds the published cursor for a snapped ghost, analogously to the mutable subscriber in the cell-drop test. The release's permission check projects the tear at the armed candidate's actual cursor. The commit reads the subscriber-modified public cursor and writes the other location, even when a policy would refuse it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: committing from the public cursor instead of the armed candidate
- confidence: sure

## A drop policy loses a carried page outside assigned pagers
- where: src/dnd/DragEngine/accept/prospective.ts:87 (prospectiveItems)
- scenario: Drag a pane with `placement.page: 2` from an assigned pager into an ordinary strip with an acceptPolicy that sorts panes into lanes using their page tags. The policy sees the incoming pane without the tag, while a successful move into the strip retains the tag. The same mismatch applies when the destination pager uses flowed mode.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clearing page unconditionally on projected arrivals
- confidence: sure

## A cached tear still scans every source tab on each hover sample
- where: src/dnd/DragEngine/commit/tear.ts:107 (tearSizeReader)
- scenario: Tear an editor tab from a stack with many open tabs into a floating ancestor containing only that stack. Each pointermove reads and filters the stack's complete child list, then revisits every visible tab for measurements and collapse status, even when the tear layout cache hits. The cost grows with the source stack independently of the size of the item list checked by the destination.
- evidence: read
- severity: low
- fix:
- size: design
- cause: cache validation reconstructs all layout inputs per sample
- confidence: sure

## An existing-stack dock ignores a refusal set at transaction begin
- where: src/dnd/DragEngine/commit/drop.ts:57 (commitDrop)
- scenario: Tear a panel into a floating parent, then drag it onto a tab in a tear-enabled stack. A synchronous `transaction.begin` observer for `dockStack` sets that stack's `accepts` config to false, for example as the workspace starts a layout change. The inner recheck confirms the same stack and tab still exist, then moves the panel and clears its floating metadata despite the live refusal.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/check.ts
- size: function
- cause: the in-transaction guard checks destination identity but omits drop acceptance rules
- confidence: sure

## Docking can write a stack selection into a different strategy
- where: src/dnd/DragEngine/commit/drop.ts:61 (commitDrop)
- scenario: Drop a floating panel onto an existing stack tab. A synchronous `node.moved` listener converts that stack to a strip after the new panel arrives. When dockNode returns, the drop writes `activeId` into the strip's config. If the listener instead rehomes the panel, setActiveChild throws after the dock already moved it and cleared its floating metadata.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selecting the new tab after synchronous move observers without checking the live stack and membership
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
