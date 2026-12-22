## The event loop cutoff drops the publication that closes an observed throttle episode
- where: src/store/transaction.ts:294 (abandon)
- scenario: On a throttled store, a throttle.pending listener mirrors metadata between two panes, flushing the current episode and then writing the other pane. When the response limit is reached, the most recently delivered pending episode can already have been published by that listener's flush, with throttle.published still queued at the rejected response depth. abandon drops that event after the publisher has removed the episode. A consumer tracking pending panes from the event pair keeps the pane pending indefinitely even though getPending returns null.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts, src/throttle/publisher/gate.ts
- size: design
- cause: publication bookkeeping advances before delivery and abandonment discards the corresponding edge
- confidence: sure

## A headless floating replacement inherits the default position instead of the rendered one
- where: src/store/replace-slot.ts:155 (captureRow)
- scenario: A headless consumer uses runStrategyForContainer with floatingStrategy and an externally managed state that places pane A away from its default corner, then stacks another pane onto A. runStrategyForContainer records that rendered state in the headless layout inputs. captureRow reads only persisted store state or seeds from the child list, so floating.renameChild renames the default position and writes it into the store. The wrapper appears at the corner when the consumer lays it out with the replacement state, rather than taking A's old position.
- evidence: read
- severity: medium
- size: function
- cause: slot capture ignores the headless renderer's recorded strategy state
- confidence: sure

## A cached replacement trial misses new headless content measurements
- where: src/store/replace-slot.ts:147 (captureRow)
- scenario: A headless drag host lays out a desktop with runStrategyForContainer and measures a content-sized window at 240px wide. Hover a stack or split onto that window, then render again with a 480px natural width and the same viewport. The headless renderer replaces its saved natural-size map without writing to the store. The trial validators re-read the map captured by the first trial, so repeated hover can reuse replacement hints derived from the old width while the real drop takes the new width.
- evidence: read
- severity: medium
- size: function
- cause: the measurement validator closes over a snapshot of the headless natural-size map
- confidence: sure

## A subscriber that writes and flushes can recursively notify itself until the stack overflows
- where: src/store/transaction.ts:313 (notifyAfterDelivery)
- scenario: A store subscriber synchronizes another pane's settings, then calls flushNow so the next observer sees the synchronized values immediately. If two subscribers keep adjusting the same setting in opposite directions, each dirty write lets the next flush bypass the publisher's already-notifying guard. Subscriber delivery runs directly with no delivery session, so the notifications recurse until a RangeError, which the subscriber error handler logs. Store event feedback has a bounded delivery loop, but this synchronous publication feedback bypasses it.
- evidence: read
- severity: low
- fix: src/throttle/publisher/drain.ts, src/store/store.ts
- size: design
- cause: subscriber callbacks run outside the tracked response queue
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts
src/store/store.ts
src/store/transaction.ts

<!-- done: 4 findings, files read: 5 -->
