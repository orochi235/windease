## A stack can publish its tab switch while its chosen tab is still filtered out
- where: src/throttle/publisher/globals.ts:88 (chosenLinks)
- scenario: Mount a stack with visible tabs A and B and an includeChild filter that excludes B while B's metadata says it is unavailable. With lifecycle dwell enabled, hide and immediately show B before the hide publishes, then update its metadata to make it available and select B in the stack. Truth chooses B, but the published B still fails the filter. Because published B is lifecycle-visible and has the same parent, the stack's selection publishes ahead of B and the layout falls back to A until B's dwell expires. The stack and B should publish together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lifecycle visibility used as a proxy for layout eligibility
- confidence: sure

## Resizing a host leaves an obsolete dwell deadline in getPending
- where: src/throttle/publisher/globals.ts:55 (publicationLinks)
- scenario: In a hosted shelf with bounded overflow, put two 100×100 panes in a 100×100 viewport. Start with the first pane hidden and the second visible. With lifecycle dwell enabled, show the first pane and edit the shelf's config without changing its capacity. The shelf now waits on the first pane because truth draws only that pane. Read the shelf's pending deadline, then widen the host to 200×100 without a store write. Truth now draws both panes, so the shelf no longer has a chosen-child gate, but getPending still reports the first pane's dwell deadline. If the first scheduled flush has already deferred the shelf, the old deadline also stays armed until the timer fires or another store write prompts a recheck.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts, src/store/store.ts, src/container-host/state.ts
- size: design
- cause: publication links and wakeups ignore host input changes
- confidence: likely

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

<!-- done: 2 findings, files read: 11 -->
