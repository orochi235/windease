## A stagger timer armed for a dwell deadline makes `schedule()` ignore every other write until that dwell ends
- where: src/throttle/publisher/flush.ts:386 (scheduleNextWave), with the early return at src/throttle/publisher/flush.ts:99 (schedule)
- scenario: `throttle: { notifyMs: 10, dwell: { focus: 500 }, stagger: { batch: 1, ms: 40 } }`, roots `b`, `a`, `c`, `d` registered in that order and published, `a` focused. At t=0 `setMeta(b)` and `setMeta(a)`. The t=10 wave publishes `b` and leaves `a` over budget; a store subscriber told of that wave calls `focusNode(c)`. `a` and the new entry `c` are now one focus group due at 510. Because the group holds an overflow member (`a`) and a member absent from the wave's snapshot (`c`), `hasOverflow` is set, and the timer is armed as kind `'stagger'` at `max(earliest, now + 40)` = 510. At t=20 `setMeta(d)` should publish at t=30, but `schedule()` returns for any scheduled `'stagger'` without comparing deadlines, so `d` is withheld until t=510. With a `'dwell'` timer at the same deadline it would have published at t=30.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: stagger kind given to a deadline set by dwell, and schedule() trusts the kind instead of the time
- confidence: sure

## With a focus dwell, closing the focused pane (or opening a pane and focusing it) is held for the dwell, though structural changes are documented to skip it
- where: src/throttle/publisher/gate.ts:54 (bypassesDwell), with the focus link added at src/throttle/publisher/globals.ts:73 (linkedEntries)
- scenario: `throttle: { dwell: { focus: 150 } }`, container `z` with published panes `a` (focused) and `b`. `store.unregisterNode('a')` hands focus to `b`. `a` and `z` are marked `bypass`, but `b` carries a 150ms focus dwell and is linked to `a` through `focusLinks`, so the whole group `{a, z, b}` fails `ready()` until `b`'s gate opens. The closed pane stays on screen, and `z`'s child order stays stale, for 150ms. `getPending('a')` reports `bypass: true` beside an `eligibleAt` 150ms away. The same happens when a pane is registered and focused: the old pane's blur dwell withholds the new pane's registration. `PendingPublish.bypass` says a structural change "skips dwell entirely", and the throttling design says unregister and register bypass dwell because "a dead node cannot be rendered and a new node should not wait to appear". Focus has to change hands atomically, but the structural side should release the group rather than inherit its partner's dwell.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/gate.ts, src/throttle/publisher/globals.ts, src/store.throttle.test.ts
- size: design
- cause: bypass is shared across structural links but not across the focus link
- confidence: likely

## `flushNow()` inside the notify window publishes new siblings one at a time, which is quadratic
- where: src/throttle/publisher/flush.ts:239 (publishWave)
- scenario: `throttle: { notifyMs: 32 }`; a host registers 2,000 panes under one published container (or 2,000 roots), then calls `store.flushNow()` to show them at once. The loop that gathers new siblings into one projection requires `ready(sibling)`, which tests `now >= member.notifyAt`. Every sibling's `notifyAt` is still 32ms ahead, so it breaks at the first one even though `full` is meant to bypass every gate. Each pane then goes through its own `publishGroup`, whose `projectPublishedOrder` filters the parent's whole `childOrder` (for roots, `publishGlobals` walks all root ids): about 4 million lookups and 2,000 rebuilt parent records. The same panes published by the ordinary timer are gathered and projected once. `published` listeners also see the parent's order grow one child per event instead of the settled order.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: line
- cause: sibling gathering checks the notify gate that a full flush bypasses
- confidence: sure

## `coalesced` is described as a count of dirty marks, but it counts transactions
- where: src/throttle/publisher/state.ts:37 (DirtyEntry.coalesced)
- scenario: after a pane is already pending, one `store.transact` sets its meta, its placement and its hints. `commitChanges` marks each changed node once per transaction, so `coalesced` rises by 1, as `PendingPublish.coalesced` in payloads.ts and docs/concepts.md say. The comment here ("Dirty-marks that landed while this entry was already pending") and README's "Introspecting what's withheld" ("the number of internal dirty-marks folded into this publish, not a count of store operations") tell a reader to expect 3, as does the guide's 10.03 page. The README and the API reference give two different definitions of one public field.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts, README.md, src/guide/10-03-pending.stories.mdx
- size: line
- cause: docs left behind when marks became per transaction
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
