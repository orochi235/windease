## Hydration can publish a move before its newly registered destination
- where: src/throttle/publisher/drain.ts:70 (reset)
- scenario: Hydrate a snapshot containing roots X and P and a child C under P, with dirty episodes for X and C. In X's published listener, register a new root Q and move C into Q. The reset drain includes C and its already published source P but excludes Q, which is new to both the drain snapshot and the published map. C's published event then exposes a membership pointing to an absent node. The move and both parent records should publish together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts
- size: function
- cause: drain excludes new records even when they are required move dependencies
- confidence: sure

## Hydration can leave the published focus index pointing at a blurred record
- where: src/throttle/publisher/drain.ts:70 (reset)
- scenario: Hydrate a snapshot with A focused, with dirty episodes for A and an unrelated X inserted first. In X's published listener, register a focus-capable root B, show it, and focus it. The drain can publish A's blur but excludes the new B. The focus index still reports A because B's focused record has not published, even though A's published machine reads blurred. The focus handoff should publish both sides together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts
- size: function
- cause: drain excludes the new side of a linked focus handoff
- confidence: sure

## A new parent dwell can delay a child whose order already published
- where: src/throttle/publisher/globals.ts:57 (pendingParent)
- scenario: With 10 ms notification windows, a one-node stagger batch spaced 40 ms apart, and 100 ms lifecycle dwell, register two children under an already published visible parent. The first wave publishes the parent and first child, retaining the full intended order for the second child. Hide the parent immediately after that wave. The second child now inherits the parent's new 100 ms gate in getPending and misses its stagger wave, even though its slot is already available in the published order projection. Only changes that still need the parent's order should wait for that parent episode.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: parent dependency checks the dirty map without checking the retained order
- confidence: sure

## A reentrant flush can notify subscribers before delivering its publication event
- where: src/throttle/publisher/flush.ts:188 (publishWave)
- scenario: Keep two registered nodes A and B pending and call flushNow from A's throttle.published listener. The nested flush installs B, queues B's throttle.published edge behind A's listeners, and immediately invokes store subscribers. A subscriber sees B's new record while its event-driven pending indicator still contains B. The documented event-before-subscriber order should hold for B as well.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts, src/throttle/publisher/drain.ts
- size: design
- cause: episode delivery is queued during reentrancy but subscriber notification is immediate
- confidence: sure

## Unthrottled mutations still read the throttle clock
- where: src/throttle/publisher/flush.ts:85 (schedule)
- scenario: Register and update nodes on a Store without a throttle policy. Each schedule call reads the clock just to compare a microtask deadline, and arming the first microtask reads it again to compute a delay that the microtask never uses. The documented passthrough path should schedule its coalesced microtask without querying the throttle clock.
- evidence: read
- severity: low
- fix:
- size: function
- cause: passthrough uses timed scheduling logic
- confidence: sure

## A reentrant edit absorbed by hydration leaves an empty notification timer
- where: src/throttle/publisher/drain.ts:86 (reset)
- scenario: On a store with notifyMs of 10, make roots A and B pending and hydrate. In A's throttle.published listener, call setMeta on B. This schedules a fresh timer, but reset then publishes B's existing episode with that edit and notifies subscribers. Ten milliseconds later, the timer fires with no work and notifies subscribers again. Once the reset has absorbed the edit, there should be no scheduled notification for it.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: function
- cause: reset cancels before callbacks but never checks whether their scheduled work was drained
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

<!-- done: 6 findings, files read: 11 -->
