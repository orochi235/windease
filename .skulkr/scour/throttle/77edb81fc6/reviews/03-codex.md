## A dwell wakeup delays unrelated changes past their notify window
- where: src/throttle/publisher/flush.ts:8 (schedule)
- scenario: With notifyMs 10 and lifecycle dwell 500, hide A at t=0 and let the first flush arm the dwell wakeup at t=500. Edit B's title or move B at t=20. The existing timer blocks the new schedule, so B stays stale until t=500 instead of publishing at t=30. A structural mark that opens A's own gate also leaves the old timer in place.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts
- size: design
- cause: shared scheduling flag for incompatible deadlines
- confidence: sure

## Stagger exposes parent and child records from opposite sides of a structural edit
- where: src/throttle/publisher/flush.ts:56 (flush)
- scenario: With stagger batch 1 and a settled tree, move a child between two containers. The old parent's new childOrder can publish in the first wave while the child still names that parent and the destination still omits the child. Subscribers see the child disappear until later waves. Registering two roots together also exposes both IDs in rootIds while only one record exists.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts
- size: design
- cause: structural edits split across independent record waves
- confidence: sure

## Published focus changes before the published focus machines
- where: src/throttle/publisher/flush.ts:78 (flush)
- scenario: With lifecycle-independent focus dwell of 150ms, flush an initial focus on A, then focus B and let the microtask run. Both focus records are held, but focusedId immediately reads B while getNode(A).focus.state remains focused and getNode(B).focus.state remains blurred. Even without stagger, a same-store read answers focus two ways until dwell completes.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts
- size: design
- cause: global focus projected independently of its gated records
- confidence: sure

## A published machine's successful send never schedules its new state
- where: src/throttle/publisher/gate.ts:12 (publishedRecord)
- scenario: Register a mounted node on a throttled store and publish it, then call getNode(id).lifecycle.send('show'), as the repository's store.throttle.test.ts does. The live machine becomes visible but the frozen published view stays mounted indefinitely if no Store mutation follows. Even flushNow() leaves it mounted because the forwarded transition never marked the node dirty.
- evidence: read
- severity: medium
- fix: src/fsm.ts, src/store/store.ts, src/throttle/publisher/mark.ts
- size: design
- cause: live machine transitions outside Store mutators skip publication tracking
- confidence: sure

## A cancelled microtask can run a newer scheduled flush early
- where: src/throttle/publisher/flush.ts:19 (runFlush)
- scenario: With default microtask scheduling, mutate A, call flushNow(), queue an observation microtask, then mutate B in the same synchronous turn. The cancelled A callback sees the flag set for B and publishes B before the observation. B's own queued callback then does nothing. The observation should run before B's scheduled flush.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts, src/throttle/publisher/drain.ts
- size: function
- cause: queued callbacks share a reusable boolean
- confidence: sure

## A listener can restart dwell after wave selection and still have the update published immediately
- where: src/throttle/publisher/flush.ts:60 (flush)
- scenario: Queue ordinary edits to A and B with lifecycle dwell 150, then hide B from A's throttle.published listener. Both nodes were selected while B was ungated. The loop publishes the new hidden B in the same wave, even though B's pending entry now has a fresh 150ms dwell.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: eligibility checked before synchronous listeners mutate the queue
- confidence: sure

## A nested drain lets the outer drain publish a replacement episode
- where: src/throttle/publisher/flush.ts:60 (flush)
- scenario: A and B are queued. In A's published handler, call flushNow() to publish B and then hide B to start a new pending episode. The outer wave still contains B's ID and flushes the replacement episode immediately. The same ID-only check in reset's drain loop can consume a replacement episode even though it started after that reset began.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/drain.ts
- size: function
- cause: snapshots identify node IDs instead of pending episodes
- confidence: sure

## Re-entrant event delivery leaves independent pending trackers out of sync
- where: src/throttle/publisher/gate.ts:40 (emitPublished)
- scenario: Register a published listener that edits a node's title once when it publishes, followed by the documented pending-set tracker. The edit emits the new pending event before the tracker receives the old published event. The tracker removes the ID even though getPending(id) reports the new episode. Conversely, an earlier pending listener calling flushNow() delivers published to the tracker before its corresponding pending, leaving a settled ID in the set.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/drain.ts, src/store/store.ts
- size: design
- cause: nested episode events overtake delivery of their outer event
- confidence: sure

## Listener writes can bypass the stagger interval for an existing backlog
- where: src/throttle/publisher/flush.ts:102 (scheduleNextWave)
- scenario: Set notifyMs 10 and stagger batch 1 with ms 40. Queue A and B, then let A's published listener edit C at t=10. The edit schedules a normal flush for t=20 and the wave scheduler yields to it. B publishes only 10ms after A instead of waiting until t=50. The same happens when a Store subscriber writes during notify.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts
- size: design
- cause: wave deadline loses to scheduling inside notification
- confidence: sure

## Reset can notify with a deleted root still in rootIds
- where: src/throttle/publisher/drain.ts:63 (reset)
- scenario: Hydrate into a throttled Store with incoming roots A and B, and unregister B in A's throttle.published listener during the reset drain. B is still queued, so its per-ID drain removes its published record. The reset had already copied the root list and never refreshes it before notifying, so subscribers see B in rootIds although getNode(B) is undefined and B's pending episode has closed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: global snapshot precedes re-entrant record changes
- confidence: sure

## Slow publication callbacks add their runtime to unrelated dwell waits
- where: src/throttle/publisher/flush.ts:132 (scheduleRecheck)
- scenario: A flush starts at t=10, publishes A, and holds B until t=50. A subscriber spends 30ms rendering. At t=40 the recheck still subtracts the original t=10 and requests a 40ms timer, so B wakes at t=80 instead of t=50.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: relative timer delay uses pre-notification time
- confidence: sure

## Wall-clock corrections can extend a short dwell by minutes
- where: src/throttle/clock.ts:21 (systemClock)
- scenario: Hide a node with a 150ms dwell, then correct the system clock backward by five minutes before its timer fires. The timer wakes on elapsed time but eligibility uses the corrected Date.now(), so the recheck arms another timer roughly five minutes out. The default starvation cap uses the same clock and cannot restore the 150ms bound.
- evidence: read
- severity: low
- fix: src/throttle/payloads.ts
- size: function
- cause: elapsed-time gates use an adjustable wall clock
- confidence: sure

## Mutating a reused policy changes dwell but leaves its default cap stale
- where: src/throttle/publisher/state.ts:93 (createPublisherState)
- scenario: Construct a store with a reusable ThrottlePolicy whose lifecycle dwell is 10ms and whose maxWaitMs is omitted. Set the same policy object's dwell to 150ms before constructing another store. The first store now reads the updated 150ms dwell through the retained policy but keeps its original 40ms cap, so it publishes even an isolated hide at 40ms. The policy is partly live and partly captured despite having been validated only at construction.
- evidence: read
- severity: low
- size: function
- fix: —
- cause: retained mutable options alongside a cached derived field
- confidence: sure

## Same-tick stagger ties follow dirty order instead of registration order
- where: src/throttle/publisher/flush.ts:49 (flush)
- scenario: Register A before B and let both settle. With stagger batch 1, write B then A in one clock tick. Both entries have the same since timestamp and the stable sort keeps B first. The throttling design specifies A first for an equal-timestamp tie.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts, src/throttle/publisher/mark.ts
- size: design
- cause: dirty-map insertion order used as registration order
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
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 14 findings, files read: 10 -->
