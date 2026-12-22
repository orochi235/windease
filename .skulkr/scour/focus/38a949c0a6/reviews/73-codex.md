## Cycle navigation discards branches whose unplaced measurement is stale
- where: src/focus/navigable.ts:130 (navigableLeaves)
- scenario: A host draws page 1 of a pager, then switches to page 2 and processes cycle navigation before refreshing its geometry. A group on page 2 still has isPlaced(group) false and isCurrent(group, published) false, while the current layout shows it. If the host has a usable rect for its child, canNavigateTo can reach the child through the group, but navigableLeaves prunes the group before consulting the layout or checking whether the measurement is current. Cycle and geometric direction navigation omit the child.
- evidence: read
- severity: medium
- size: function
- cause: unconditional geometry pruning before visibility reconciliation
- confidence: sure

## Historical reorder projections can use the new headless strategy for the old order
- where: src/focus/strategy-visibility.ts:216 (focusLayoutInputs)
- scenario: A headless host uses runStrategyForContainer to draw a stack under an application-specific strategy ID. In one transaction it changes the parent's strategy ID, reorders the children, and runs the new strip layout before transaction.end. The announcer reconstructs the old parent with the stack ID, but notedLayout keys on the lifecycle alone and validates the note against the live strip installation. The old order is therefore laid out as a strip. For example, with Editor first and visible in the old stack, reordering the other two panes while switching to a strip can suppress the change from position 1 of 1 to 1 of 3.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/focus/revealed.ts, src/focus/announcer.ts
- size: design
- cause: current renderer note reused for a historical strategy installation
- confidence: likely

## A nested desktop's focus-raise setting also raises panes outside that desktop
- where: src/focus/arrangement.ts:74 (raiseModeFor)
- scenario: Use floatingStrategy(desktopStrategy()) with no outer raise setting and inner.raise set to 'focus'. Focus the lower of two overlapping panes marked floating. Both panes are owned by the outer floating layer. raiseModeFor nevertheless returns the inner desktop's setting, and pendingRaises schedules a raise. rankingFor correctly recognizes that the child is outside the desktop, so the raise changes childOrder and puts it above the other floating pane even though the setting was scoped to the desktop.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts, src/store/focus/focus.ts, src/react/affordance-hit.ts
- size: function
- cause: raise mode selected without testing wrapper membership
- confidence: sure

## Reorder announcements trust measurements that predate both orders
- where: src/focus/announced-order.ts:66 (reorderedPeers)
- scenario: A host renders a strip with a hidden peer, then shows the peer and reorders Editor before the host refreshes geometry. The current layout projects the peer as open in both orders, but the geometry still reports it unplaced and isCurrent returns false. The shared-peer test forces believe true and drops it from both counts. With the two panes changing from [Editor, Peer] to [Peer, Editor], the announcement is silent instead of reporting Editor at position 2 of 2.
- evidence: read
- severity: medium
- size: function
- cause: stale geometry treated as a measurement of one compared arrangement
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 12 -->
