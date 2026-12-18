## A focus handoff restarts its wait with every new target, so `maxWaitMs` never publishes focus while focus keeps moving
- where: src/throttle/publisher/globals.ts:18 (focusLinks), with the group check in src/throttle/publisher/flush.ts:203 (publishWave)
- scenario: `throttle: { notifyMs: 10, dwell: { focus: 100 } }` (default cap 400ms), 8 panes, published focus on pane A. The user holds a navigation key and `focusNode` moves to the next pane every 60ms. A's entry hits its cap 400ms after it was blurred, but it is always linked to the current `focusedIdTruth`, whose entry is at most 60ms old and so never eligible. Each pane passed over publishes by itself as blurred about 160ms after its visit, before it is revisited at 480ms, so every new target starts a fresh `since` and no target reaches its own cap. `store.focusedId` and A's `focused` record stay put for as long as the key is held, and `getPending(A).eligibleAt` keeps sliding forward. README and `ThrottlePolicy.maxWaitMs` promise a starvation cap, so focus should publish by about 400ms.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts, src/throttle/publisher/flush.ts, src/throttle/publisher/gate.ts, src/throttle/publisher/mark.ts
- size: design
- cause: cap is per record, but the linked group waits for the latest member
- confidence: sure

## A long dwell armed as a `stagger` timer blocks every later notify window until it ends
- where: src/throttle/publisher/flush.ts:392 (scheduleNextWave), and the early return at src/throttle/publisher/flush.ts:99 (schedule)
- scenario: `throttle: { notifyMs: 10, dwell: { focus: 500 }, stagger: { batch: 1, ms: 40 } }`, published focus on C. At t=0 `setMeta(A)` and `setMeta(B)`. At t=10 the wave publishes A, and a `throttle.published` listener or a subscriber calls `focusNode(B)`. B was ready at the start of the wave and is now linked to C, a new entry, so `group.some(snapshot.get(id) !== member)` sets `hasOverflow` although the group is not due until t=510. The timer is armed as `kind: 'stagger'` at `max(510, 50)`. At t=20 `setMeta(Z)` calls `schedule`, which returns because a stagger timer exists. Z is withheld until at least t=510 (t=550 after the older B group takes that wave), instead of publishing at about t=30 to t=50. With the same deadline armed as `dwell`, `schedule` would have replaced it.
- evidence: read
- severity: low
- size: function
- cause: stagger timer takes a dwell deadline, and schedule never preempts a stagger timer
- confidence: sure

## `flushNow()` from a subscriber does nothing on an unthrottled store even when a change is waiting
- where: src/throttle/publisher/drain.ts:10 (flushNow)
- scenario: `new Store()` with two subscribers. The first one, on being notified, calls `store.setMeta(x, …)` and then `store.flushNow()`. In passthrough `s.dirty` is null and `globalsDirty` is never set, so `s.notifying && !s.dirty?.size && !s.globalsDirty` is true and the call returns, although `s.scheduled` holds the notification for that write. Subscribers hear of it only on the later microtask. The same code on a throttled store has `dirty.size === 1` and notifies synchronously. `Store.flushNow` documents that, outside a transaction or an event listener, subscribers are notified before it returns.
- evidence: read
- severity: low
- size: line
- cause: the reentrancy guard ignores `s.scheduled`, passthrough's only pending state
- confidence: sure

## README describes `coalesced` as internal dirty marks, but the publisher counts transactions
- where: src/throttle/publisher/mark.ts:63 (markDirty, reached once per node from commitChanges)
- scenario: with a pane already pending, `store.transact(() => { setMeta(id, a); setMeta(id, b); patchPlacement(id, c); })` adds 1 to `coalesced`, because `commitChanges` marks each node once per transaction. README.md:2779 and README.md:2789 say it "counts dirty marks" and is "the number of internal dirty-marks folded into this publish, not a count of store operations", which would give 3. README's own 3.0.0 table (line 2861), docs/concepts.md and `PendingPublish.coalesced` say one per transaction. The comment on `DirtyEntry.coalesced` (src/throttle/publisher/state.ts:36) has the old meaning too.
- evidence: read
- severity: low
- fix: README.md, src/throttle/publisher/state.ts
- size: line
- cause: docs left behind when counting moved to commit
- confidence: sure

## Files read
src/throttle/clock.ts
src/throttle/index.ts
src/throttle/payloads.ts
src/throttle/policy.ts
src/throttle/publisher/Publisher.ts
src/throttle/publisher/drain.ts
src/throttle/publisher/flush.ts
src/throttle/publisher/gate.ts
src/throttle/publisher/globals.ts
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 4 findings, files read: 11 -->
