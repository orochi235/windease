## A structural focus handoff releases a successor's pending lifecycle dwell
- where: src/throttle/publisher/gate.ts:74 (bypassesDwell)
- scenario: Configure notifyMs: 10 and lifecycle/focus dwells of 100/150 ms. Publish focused A and a mounted B in a different container. Show B, then unregister A and give B focus before the window fires. B's pending entry retains the larger focus dwell as its machine, so the structural bypass publishes B's show at 10 ms. The structural focus exception should waive the focus gate while leaving the independently triggered lifecycle gate in place. With the dwell values swapped, the same code leaves the entire gate in place.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts, src/throttle/publisher/drain.ts
- size: design
- cause: a single winning machine represents both gates
- confidence: sure

## A stack selection can publish separately from its focus handoff
- where: src/throttle/publisher/globals.ts:36 (focusLinks)
- scenario: Use notifyMs: 10 and a 100 ms focus dwell, with a stack showing focused A and a second visible tab B. In one transact call setActiveChild(stack, B) and focusNode(B). At 10 ms the stack publishes activeId B while published focus still belongs to A, now excluded by the stack. A later wave completes the handoff. The selection and focus records depend on each other and should reach the published view together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/mark.ts, src/store/container.ts
- size: function
- cause: focus linking checks ancestry and lifecycle but misses stack selection
- confidence: sure

## An old focus handoff can expire a newly shown ancestor's dwell
- where: src/throttle/publisher/gate.ts:103 (eligibleAt)
- scenario: Set notifyMs to 10, focus dwell to 100, lifecycle dwell to 300 and maxWaitMs to 300. Begin handing off focus at t=0 and select a different visible target every 60 ms so the handoff remains pending. At t=280 show a previously hidden root and focus its already-visible child. The root joins the focus group, and the existing focus cap publishes its show at t=300, after 20 ms. The cap on the old handoff should release focus dwell without expiring the root's own lifecycle gate, due at t=580.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/globals.ts, src/throttle/publisher/mark.ts, src/throttle/publisher/state.ts
- size: design
- cause: the handoff deadline caps every linked record's dwell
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
