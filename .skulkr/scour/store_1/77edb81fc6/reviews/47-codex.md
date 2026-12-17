## Raising a flow pane lets a previously raised sibling cover it again when shown
- where: src/store/focus/focus.ts:105 (raisedRank)
- scenario: In a flow parent ordered A, B, C, raise B, then raise C, then hide C. Raise A over B. A gets the same rank as C because the calculation skips hidden siblings. Show C again and it paints above A by child order, although A was raised most recently and the documented rank is one above the highest sibling's. A was below B when raised, so the no-op for a pane already on top does not apply.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: rank ceiling ignores hidden siblings
- confidence: sure

## A focus raise uses an outer container’s outdated raise setting
- where: src/store/focus/focus.ts:43 (focusNode)
- scenario: Give an outer container and its nested desktop `raise: 'focus'` and put a sibling after the desktop in the outer order. Register a placement control on a desktop pane that clears the outer container’s `raise` key when the desktop preserves the pane’s implicit position. Focusing that pane still moves the desktop after its sibling because the outer raise was planned before the control ran and the loop rechecks only the lock. The outer order should respect the setting in effect when its raise is performed.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: function
- cause: stale ancestor raise plan after a placement callback
- confidence: sure

## Store events can be dropped before an earlier queued event installs their listener
- where: src/store/events.ts:271 (StoreEmitter emit-around implementation)
- scenario: On a standalone throttled store, handle `throttle.pending` by installing a one-shot `throttle.published` listener for that node. In a transaction, change the node and call `flushNow()`. Commit queues the pending event and the flush produces the publication event in the same delivery session. With no existing publication listener or internal watcher, the fast path discards the publication event before the pending listener can install its handler. The newly installed listener misses the paired publication despite being subscribed by its delivery turn.
- evidence: read
- severity: medium
- fix: src/store/events.ts
- size: line
- cause: listener presence tested before queued delivery
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts

<!-- done: 3 findings, files read: 8 -->
