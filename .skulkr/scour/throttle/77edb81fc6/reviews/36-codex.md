## Staggered tab arrivals can briefly select an unrelated tab
- where: src/throttle/publisher/mark.ts:158 (commitChanges)
- scenario: In an established stack with `show: 'dropped'`, start with two visible tabs A and B and B selected. Register and show C and D in one notify window with stagger batch 1. The first wave publishes the stack and C, with the stack's latest `activeId` already set to D. D is still withheld, so the stack falls back to A for a wave. The visible selection should go from B to D without flashing A.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/flush.ts
- size: design
- cause: registration grouping tracks the parent order but omits the parent's selection dependency
- confidence: sure

## A stack can switch tabs while published focus stays on the tab it hid
- where: src/throttle/publisher/globals.ts:55 (focusLinks)
- scenario: Start with visible stack children A and B, with A selected and focused. Use `notifyMs: 10` and `dwell: { focus: 100 }`. Select B and focus it in the same transaction. At 10 ms the stack publishes its selection of B, but published focus still names A until 100 ms. The visible tab and the focus handoff should publish together. Both ancestors still pass `rendersSubtree` and have the same parent, so the changed stack is omitted from the focus group.
- evidence: read
- severity: medium
- fix: src/throttle/publisher/state.ts, src/store/store.ts
- size: design
- cause: focus grouping checks ancestor lifecycle and parent IDs but omits strategy visibility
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
