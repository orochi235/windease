## A structural group can publish a cycle that none of its moves creates alone
- where: src/throttle/publisher/globals.ts:107 (pendingParentsOf)
- scenario: Start with published containers A under R, B under S, and C under P under Q under A. Under notifyMs: 10 and stagger: { batch: 1, ms: 40 }, make A pending with a metadata edit at least one clock tick before the moves. Before the next notify window closes, move P under T, then A under B, then B under C. Truth is acyclic. The two later moves share a structural group through B and are selected first through A's older episode. The ancestry check tests each move against the old published tree, where B does not descend from A and C does not descend from B. The group publishes A → B → C → P → Q → A. A subscriber walking ancestors can hang before P's move gets its stagger wave. The group should wait for the move of P to break the published path.
- evidence: read
- severity: high
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: ancestry checks ignore other reparentings in the same publication
- confidence: sure

## Focus can publish inside a still-hidden branch after a move
- where: src/throttle/publisher/globals.ts:18 (focusLinks)
- scenario: With notifyMs 10 and lifecycle dwell 300, start with focused pane F in a visible strip and a visible nested container S beneath hidden root H. Show H, then move F to S before the notify window closes. The truth move preserves F's focus because H is already visible in truth. The move publishes at 10 ms while H stays hidden for 300 ms. Published focus remains on F, now in the hidden branch. The move and the ancestor becoming visible must publish together. The same gap can happen on a handoff: move S from hidden H into a visible root and focus its child, whose older metadata episode puts that focus group first under stagger. S is visible in both snapshots, so the focus link misses the reparenting and publishes focus while the child's published path still runs through H.
- evidence: read
- severity: medium
- size: function
- cause: focus dependencies track changes in owner ID and ancestor lifecycle while ignoring changes to the path
- confidence: sure

## A publication listener can make the oldest entry ready but the wave skips it
- where: src/throttle/publisher/flush.ts:239 (publishWave)
- scenario: Use the default microtask notify window, lifecycle dwell 300 and stagger batch 2. Register pane A before unrelated roots B and C. In one fake-clock tick, hide A and edit B and C metadata, so registration order breaks the timestamp tie. The wave checks A first and sets it aside for dwell. In B's throttle.published listener, move A between two other roots that were already published. This bypasses A's dwell and links the move to those roots. With the remaining wave slot the publisher skips A and publishes C, even though the older move group can start now under the stagger budget. The stale checked set and advanced cursor make the outcome depend on whether the listener made the entry ready before or after the wave first inspected it.
- evidence: read
- severity: low
- size: function
- cause: rejected wave candidates are never reconsidered after callbacks change their gates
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
