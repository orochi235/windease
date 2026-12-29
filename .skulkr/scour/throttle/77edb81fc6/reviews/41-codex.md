## A stack can publish its tab switch while focus still points to the old tab
- where: src/throttle/publisher/globals.ts:54 (focusLinks)
- scenario: With a 10 ms notify window and 100 ms focus dwell, start with a visible stack displaying focused tab A. In one `store.transact`, call `setActiveChild(stack, B)` and `focusNode(B)`. The stack's config publishes after 10 ms because its own lifecycle and parent are unchanged, while A and B's focus handoff waits until 100 ms. Subscribers see the stack displaying B with published focus on the withheld tab A. The active-tab change needs to publish with the handoff that depends on it.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts
- size: function
- cause: focus dependencies omit ancestor selection
- confidence: sure

## Reset exposes new records while still reporting their old episodes as pending
- where: src/throttle/publisher/drain.ts:62 (reset)
- scenario: With two independent nodes A and B held by a 100 ms lifecycle dwell, call the documented `store.resetPublished()` at 90 ms. In A's `throttle.published` listener, `getNode(B)` already returns B's new state, yet `getPending(B)` still reports B's old episode as withheld. If A's listener also takes 20 ms, B's eventual event reports `heldMs: 110` and `forced: false`, although reset made B's state visible at 90 ms while its dwell was still closed. The projection, pending state, and episode payload should agree on when B published.
- evidence: read
- severity: low
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: reset installs the projection before completing its episodes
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

<!-- done: 2 findings, files read: 11 -->
