## Long timers add an extra wait after a late intermediate wake
- where: src/throttle/clock.ts:22 (LongTimer)
- scenario: An application uses a 30-day timeout through the exported system clock. The first host chunk becomes due after about 25 days, but the runtime is suspended until day 29 while the monotonic clock advances. On resume the callback schedules the original five-day remainder, so the timer fires around day 34 instead of waiting only until day 30.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: function
- cause: Remaining time is decremented by the nominal chunk length instead of measured against an absolute deadline.
- confidence: sure

## Registering a focus successor can also waive the departing pane's lifecycle dwell
- where: src/throttle/publisher/gate.ts:74 (bypassesDwell)
- scenario: With `notifyMs: 10` and `dwell: { lifecycle: 100, focus: 300 }`, publish a root containing one visible, focused pane A. Hide A, then register, show, and focus a new sibling B in the same notify window. A's hide and blur leave focus as its longest dwell. B's registration opens the focus handoff, and the publisher releases A's hidden record at 10 ms even though A's 100 ms lifecycle dwell is still running.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts, src/throttle/publisher/drain.ts
- size: design
- cause: Only the winning machine's duration is retained, so waiving that machine's focus dwell erases the shorter lifecycle dwell with it.
- confidence: sure

## Focus can remain unpublished forever when a fresh target arrives at each notify boundary
- where: src/throttle/publisher/flush.ts:185 (publishWave)
- scenario: Use a 100 ms notify window, 50 ms focus dwell, and a 200 ms max-wait cap. In a published list of focusable panes, a keyboard or feed driver focuses a different pane every 100 ms. With an injected clock, queue the driver's boundary callbacks before the publication callbacks for those timestamps. Each time the publisher wakes, the latest target has just entered the next notify window. The original focus remains published even after the handoff's cap expires. This repeats for as long as the driver selects fresh targets.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/gate.ts
- size: design
- cause: A fresh focus target inherits the handoff's expired dwell cap but keeps a separate future notify deadline, which blocks the whole handoff.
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

<!-- done: 3 findings, files read: 11 -->

