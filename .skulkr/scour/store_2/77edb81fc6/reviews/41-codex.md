## Rehome can pull back a pane that a teardown hook already moved elsewhere
- where: src/store/lifecycle.ts:242 (unregisterNode)
- scenario: A React binding unmounts with `rehome`. Its owned child is destroyed first, and that child's container strategy departure hook moves an unrelated surviving pane from the closing container to another open container. The outer rehome still passes the pane's pre-hook ID to `moveNodes`, which uses its current parent and moves it a second time to the rehome target. If the hook unregistered the pane instead, the stale ID makes the whole teardown throw. Rehome should transfer the children still belonging to the closing record.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: rehome roster captured before teardown hooks
- confidence: sure

## Rehoming can leave the source's actual former parent uncoalesced
- where: src/store/lifecycle.ts:251 (unregisterNode)
- scenario: Rehome the children of a group from a root into an open tray. The tray's `land` hook moves the now-empty group into another group's last slot. The outer unregister then removes it from that new parent, but coalesces only the old root. The new parent remains empty even with `autoPrune: true`. The coalescence should follow the group to the parent from which it was actually removed.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: former parent recorded before the rehome callback
- confidence: sure

## A tab returned by a departure hook still triggers stack fallback
- where: src/store/move/move-node.ts:124 (moveOne)
- scenario: Move the active tab A out of a stack configured with `activeId: A, fallback: 'next'`. Its attached strategy's `depart` hook moves A back into that stack, with `show: 'dropped'` unset. The outer move's saved departures still contains A, so it activates its neighbor even though A returned and still owns the selection. The same happens in `moveNodes` when an earlier tab's departure hook returns A before the batch runs fallback.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: stack fallback treats pre-hook departures as final
- confidence: sure

## Float placement runs after a departure hook redirects or destroys the pane
- where: src/store/move/move-node.ts:130 (moveOne)
- scenario: Call `floatNode` to tear a pane into a floating tray. The source strategy's `depart` hook moves the pane onward into a different container or sends its lifecycle `destroy` event. The lifecycle object still matches, so the outer move calls `PLACE_ARRIVAL`. The float callback can then write placement and size on the redirected or destroyed pane and install a float-state entry for it in a tray that cannot draw it. Run the placement callback only for a live pane still resident at the intended destination.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: arrival guard checks record identity alone
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts
src/store/move/reorder.ts

<!-- done: 4 findings, files read: 8 -->
