## Reusing a node ID across root and child registrations corrupts published rootIds
- where: src/throttle/publisher/globals.ts:71 (publishGlobals)
- scenario: Publish a root X and a separate container P, then unregister X and register a fresh X under P before the next flush. After the replacement publishes, rootIds still contains X because the previous-root preservation loop checks only that a published record with that ID exists. The entry persists with no dirty records left to repair it. In the reverse direction, when a child ID is reused for a root, an unrelated earlier stagger group can expose the ID in rootIds while its published record is still a child.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root projection checks ID existence without checking published membership
- confidence: sure

## Dwell and stagger wakes can publish fresh edits before their notify window opens
- where: src/throttle/publisher/flush.ts:206 (publishWave)
- scenario: With notifyMs: 100 and a 120 ms lifecycle dwell, hide A at t=0 and let the t=100 flush arm a dwell wake for t=120. Set clean B's metadata at t=110. The existing wake publishes B after 10 ms instead of its 100 ms window. The same happens with stagger: { batch: 1, ms: 40 } when the subscriber for A's first wave marks clean B dirty. The next stagger wake publishes B after 40 ms.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wave eligibility omits the notify deadline for new entries
- confidence: sure

## A pin index update can permanently drop a nested container's withheld children
- where: src/throttle/publisher/flush.ts:22 (projectPublishedOrder)
- scenario: With stagger.batch: 1 and a published parent P that allows pinning, register nested container A and then sibling B under P. Pin A at index 1 and register C under A before the first wave. P and A publish together with A projected at index 0 and C withheld. The next wave publishes B and corrects A's pin to 1 by replacing A's published record, losing the withheld child order keyed to the old record. When C publishes in the following wave, A's order stays empty even though C's published membership points to A.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: membership projection replaces a record without carrying forward its withheld child order
- confidence: sure

## Hydration can expose half a focus handoff made by a publication listener
- where: src/throttle/publisher/drain.ts:69 (reset)
- scenario: Hydrate a throttled store from a snapshot whose records are visited in the order R, A, B, with A focused. In the throttle.published callback for R, call focusNode(B). A and B both already have pending entries, so the focus writes join those entries. The reset loop publishes A's blur alone and emits its event. At that event, both machines read blurred while focusedId still points to A. The index and machines should switch together as they do in a regular publication wave.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: reset drains episodes individually instead of committing linked records as a group
- confidence: sure

## Focus handoffs involving an empty string ID publish in separate waves
- where: src/throttle/publisher/globals.ts:38 (linkedEntries)
- scenario: Register a focusable node using asNodeId('') and another using asNodeId('other'), then publish focus on the first. With stagger.batch: 1, focus the second. The empty ID fails the truthiness check for the previous owner, so its blur can publish alone while focusedId still identifies it, even though its published focus state is blurred. Both focus records should publish in the same wave.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check treats a valid ID as absent
- confidence: sure

## Cancelling a clock timer silently skips legitimate nullish handles
- where: src/throttle/publisher/flush.ts:107 (cancelScheduled)
- scenario: Supply a clock backed by a host that maintains one alarm per clock instance and identifies that alarm with a void handle. Configure notifyMs and call flushNow after a write. The scheduled timer is invalidated in the publisher but clearTimeout never runs, so the host alarm stays armed and retains its callback until it fires. The documented opaque TimerHandle permits this clock and cancellation should release its alarm immediately.
- evidence: read
- severity: low
- fix: src/throttle/publisher/state.ts
- size: function
- cause: no-timer sentinel overlaps valid opaque handles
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
