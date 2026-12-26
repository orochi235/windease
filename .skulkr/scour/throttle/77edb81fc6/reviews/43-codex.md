## A structural focus handoff can publish a lifecycle transition before its dwell expires
- where: src/throttle/publisher/gate.ts:74 (bypassesDwell)
- scenario: With notifyMs 10, focus dwell 150, and lifecycle dwell 100, start with visible A published and focused. Register and show B, focus B, then hide A before the notify window ends. A's blur sets the winning focus dwell and its hide restarts that dwell without replacing the machine tag. B's registration opens A's focus gate, but the code opens A's entire gate and publishes the hide at 10 ms. A's independent lifecycle dwell should still hold the linked publication until the hide has settled.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts, src/throttle/publisher/drain.ts
- size: design
- cause: a focus-specific bypass is applied to a single merged dwell gate
- confidence: sure

## A staggered tab registration can flash an unrelated active tab
- where: src/throttle/publisher/flush.ts:33 (syncPublishedRecord)
- scenario: Publish a visible stack with tabs A and B in that order and B active. With stagger batch 1, register and show C and D in the same notify window, then set the stack's activeId to D with updateContainerConfig. The first registration wave installs the stack and C, filters D out of the order, and still exposes activeId D. The stack falls back to A until the next wave publishes D. B should remain active until the new selection can be shown, or the selection and its target should publish together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts, src/throttle/publisher/mark.ts
- size: design
- cause: child-order projection ignores the configuration's dependency on a withheld child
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
