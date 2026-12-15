## Fresh changes can wait behind an unrelated dwell timer
- where: src/throttle/publisher/flush.ts:10 (schedule)
- scenario: Hide a panel with a 500 ms lifecycle dwell and a 16 ms notify window. Once the first flush arms a recheck for 500 ms, update the title of a different, clean panel at 50 ms. The existing timer suppresses scheduling and the title waits until 500 ms, although it should publish on its own notify window. A structural bypass of the same panel also cannot bring the wake forward.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts, src/throttle/publisher/drain.ts
- size: design
- cause: held-entry wake and notify window share one scheduled flag
- confidence: sure

## A cancelled microtask can run work scheduled after a synchronous drain
- where: src/throttle/publisher/flush.ts:18 (runFlush)
- scenario: On the default microtask path, change a node, call flushNow(), queue a promise continuation, and change the node again. The first change's cancelled microtask sees the scheduling flag set by the second change and publishes before the intervening continuation. The second change's own microtask was queued after that continuation.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts, src/throttle/publisher/drain.ts
- size: function
- cause: callbacks test a shared flag instead of their own scheduling token
- confidence: sure

## Published root IDs can name nodes missing from the published map
- where: src/throttle/publisher/flush.ts:78 (flush)
- scenario: With stagger batch 1, register two roots in one turn. The first wave publishes one node but copies both truth root IDs. Subscribers iterating rootIds and looking the IDs up in nodes encounter a missing root until the next wave.
- evidence: read
- severity: medium
- size: design
- cause: global projection advances independently of the published node wave
- confidence: sure

## Focus changes become visible through focusedId before their node records publish
- where: src/throttle/publisher/flush.ts:78 (flush)
- scenario: With focus dwell configured, focus a visible panel and let the first flush run while the focus record is still held. focusedId already names the new panel, whose published focus machine still reads blurred. If nothing else publishes, the same flush skips notifying subscribers, even though focusedId changed.
- evidence: read
- severity: medium
- size: design
- cause: focusedId is copied from truth without gating or subscriber invalidation
- confidence: sure

## An event listener can restart a later node's dwell after the wave has already admitted it
- where: src/throttle/publisher/flush.ts:59 (flush)
- scenario: Two pending panels are eligible in the same wave. The first panel's throttle.published listener hides the second panel, restarting its lifecycle dwell. The wave still publishes the second panel's newly hidden record immediately, even though neither its restarted dwell nor its starvation cap has elapsed.
- evidence: read
- severity: medium
- size: function
- cause: eligibility is snapshotted before callbacks can re-dirty later entries
- confidence: sure

## A nested drain can make an outer wave publish a fresh pending episode
- where: src/throttle/publisher/flush.ts:60 (flush)
- scenario: A and B are eligible. A's published listener calls flushNow(), which publishes B, then hides B with lifecycle dwell enabled. The outer wave looks up B by ID, takes the new episode, and publishes it on the old episode's admission. B should retain its new dwell deadline.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/drain.ts
- size: function
- cause: wave snapshots identify IDs but do not identify pending episodes
- confidence: sure

## Reentrant event delivery can leave a pending tracker permanently out of sync
- where: src/throttle/publisher/mark.ts:84 (markDirty)
- scenario: Register a throttle.pending listener that calls flushNow() to surface an urgent update, then register the documented Set tracker. On the next dirty mark, the first listener causes throttle.published to reach the tracker before the tracker receives throttle.pending. The tracker deletes an absent ID, then adds it after publication and keeps it even though getPending(id) is null.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/gate.ts, src/throttle/publisher/state.ts
- size: design
- cause: nested throttle event delivery can overtake an in-progress emission
- confidence: sure

## Equal-time stagger waves use dirty-mark order instead of registration order
- where: src/throttle/publisher/flush.ts:49 (flush)
- scenario: Register A before B and flush the initial state. With stagger batch 1, update B and then A in the same clock tick. Both entries have the same since timestamp, so the stable sort publishes B first. The transition-throttling design specifies registration order as the tiebreaker, which puts A first.
- evidence: read
- severity: low
- size: function
- cause: equal timestamps preserve dirty-map insertion order
- confidence: sure

## Time spent notifying subscribers is added to the remaining dwell delay
- where: src/throttle/publisher/flush.ts:131 (scheduleRecheck)
- scenario: At a flush starting at 20 ms, publish a title change while another panel is held until 100 ms. If synchronous listeners or subscribers take 50 ms, the timer is armed at 70 ms with an 80 ms delay, waking at 150 ms. The remaining delay at the time the timer is armed is 30 ms.
- evidence: read
- severity: low
- size: line
- cause: timer delay uses the timestamp taken before callbacks
- confidence: sure

## Reset can notify with a root ID whose record it deleted during the same drain
- where: src/throttle/publisher/drain.ts:82 (reset)
- scenario: Rehydrate with two pending roots A and B. A's throttle.published listener unregisters B, which is still in the drain snapshot. Reset deletes B's published record on B's turn, but the published root list was copied before the listener ran and still names B at the synchronous subscriber notification. The next scheduled flush repairs the list.
- evidence: read
- severity: medium
- size: function
- cause: reset refreshes later node slots after callbacks but only copies globals before them
- confidence: sure

## Mutating a shared configuration changes live dwell without updating the default starvation cap
- where: src/throttle/publisher/state.ts:93 (createPublisherState)
- scenario: Construct a store with a shared policy object whose lifecycle dwell is 50 ms, then change that object's lifecycle dwell to 500 ms. A subsequent isolated hide gets a 500 ms dwell from the mutated object but is published after 200 ms by the cap cached at construction. Construction-time settings or live settings would yield a consistent pair of deadlines.
- evidence: read
- severity: low
- size: function
- cause: validated policy is kept by reference while its derived cap is cached
- confidence: sure

## A stagger wave can expose a child before its parent's order includes it
- where: src/throttle/publisher/flush.ts:57 (flush)
- scenario: Register a child under an already published container with stagger batch 1. Registration marks the child before updating and marking the parent. The first wave publishes the child and notifies subscribers while the published parent's childOrder still omits it. Looking up the child's parent succeeds, but traversing that parent's children cannot find it until the next wave.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts, src/store/lifecycle.ts
- size: design
- cause: stagger slices individual records of a bidirectional structural update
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

<!-- done: 12 findings, files read: 10 -->
