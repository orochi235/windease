## A queued registration is treated as part of a stack's synchronous build
- where: src/store/container.ts:98 (markPopulating)
- scenario: Queue a microtask to register tab B in a stack, then synchronously create that stack with activeId A and show: 'dropped' and add A before the microtask runs. B registers after the documented synchronous build, but its callback runs before the cleanup scheduled by markPopulating. The store leaves A selected instead of activating the arriving B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: population lifetime depends on microtask queue order
- confidence: sure

## A nested transaction can report focus transitions in reverse order
- where: src/store/core.ts:219 (transact)
- scenario: With A focused, send 'focus' directly to B's focus machine. The store queues B's focus notification and then A's blur notification. In the listener for B's focus, start a transaction that focuses A again. The nested transaction emits A's new focus before the outer queue emits A's earlier blur, leaving an event-driven observer with A blurred while truth has A focused.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: nested transaction bypasses earlier queued focus transitions
- confidence: sure

## A state write can survive a round trip through a different strategy
- where: src/store/container.ts:150 (setContainerState)
- scenario: Change a strip with existing state to grid. In the strategy-change listener, initialize grid state. The reset notification runs first. If its listener switches grid to stack and then back to grid, the original initialization resumes and writes into the replacement grid installation because the lifecycle, strategy ID and installation token still match. The old initialization belongs to the grid installation that already ended.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: installation token changes on capability removal only
- confidence: sure

## Rehoming can destroy some children before a callback invalidates the destination
- where: src/store/lifecycle.ts:160 (unregisterNode)
- scenario: Unmount a JSX group configured to rehome its children, with a locally declared child and an imperatively added child. The binding marks the locally declared child for destruction first. A listener for that child's unregistration destroys the destination through its lifecycle machine. The following moveNodes call rejects the destroyed destination after the first child is gone, leaving the imperatively added child in the unmounting group.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: destruction callbacks run between rehome validation and transfer
- confidence: sure

## A wrapper destroyed on show survives a failed stack or split
- where: src/store/lifecycle.ts:207 (registerVisibleWrapper)
- scenario: A node.transitioned listener sends destroy directly to the new group's lifecycle when stackNodes or splitInto shows it. The helper only verifies survival before showing the group, so wrapping continues and later fails on the destroyed destination, leaving the provisional group in the parent order. The rejected wrapper should be cleaned up before any slot or pane work.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper survival check precedes the visible transition
- confidence: sure

## Reopening a tab during blur can put focus on the withheld tab
- where: src/store/focus/succession.ts:38 (succeedFocusLeaving)
- scenario: A stack uses fallback: 'next' with tab A active and focused and tab B next. Hiding A activates B before focus succession. If A's blur listener shows A again, succession restores focus to A solely because its lifecycle reopened, even though the stack still selects B and A remains unplaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reopening check ignores strategy visibility
- confidence: sure

## A stale activeId disables fallback for the tab the stack actually shows
- where: src/store/fallback.ts:12 (stackFallback)
- scenario: A stack has activeId A and tabs A, B and C. Unregister A while fallback is unset, then set fallback: 'next' and hide B. The stack shows B before the hide because its configured ID is absent, but fallback only recognizes A and leaves that stale ID in config. C appears temporarily and then loses selection when B is shown again, whereas the hide should have selected C explicitly.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: departure checks the configured ID instead of the effective selection
- confidence: sure

## Files read

src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts

<!-- done: 7 findings, files read: 8 -->
