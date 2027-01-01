## A stack can publish its tab selection before the chosen tab's filter change
- where: src/throttle/publisher/globals.ts:110 (chosenLinks)
- scenario: A ContainerHost filters tabs by `includeChild: (node) => node.activity?.excluded !== true`, as in src/container-host.test.ts. A published stack shows A, and its other tab B is lifecycle-visible but filtered out. In one transaction, clear B's exclusion and set the stack's activeId to B. With stagger batch 1 and the parent registered first, the parent can publish the new activeId while B is still filtered from the published layout. The layout falls back to A until the next wave. The activeId and the change that makes B drawable should publish together.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts, src/store/store.ts, src/showing.ts
- size: function
- cause: lifecycle visibility treated as sufficient layout admission
- confidence: sure

## A resize in a publication listener can leave the rest of the wave using stale layout links
- where: src/throttle/publisher/flush.ts:225 (publishWave)
- scenario: Use the responsive stack from src/store.throttle.test.ts that chooses A at width 300 and B at width 100. Start wide with A published and B still mounted. Queue an edit to an older independent root, show B with a 100 ms lifecycle dwell, and edit the stack's config in the same notify window. On the independent root's throttle.published event at 10 ms, shrink the stack to width 100 through ContainerHost.setViewport. The wave still installs the stack edit with B held because its focus gate retains the wide layout's links. With the narrow layout, the stack and B should wait and publish together.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the wave refreshes layout links only when the dirty revision changes
- confidence: sure

## A resize that opens a pending container's gate leaves its old dwell timer armed
- where: src/throttle/publisher/flush.ts:473 (scheduleNextWave)
- scenario: Start the responsive stack from src/store.throttle.test.ts at width 100, with A published and B mounted. Show B with 100 ms lifecycle dwell and edit the stack config with notifyMs 10. The 10 ms wave finds the stack linked to B and arms the next wake at 100 ms. At 20 ms, widen the host to 300 so it chooses A again. getPending now shows the stack's gate is already open and its notify window has passed, but setViewport only invalidates the layout. With no subsequent store write the config waits until 100 ms.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/Publisher.ts, src/store/store.ts, src/container-host/wire.ts
- size: design
- cause: layout input invalidation does not recheck the publisher's armed wake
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
