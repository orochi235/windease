## Drop fixtures run landing hooks for drops that fail preflight
- where: src/test-utils/drop-outcome.ts:35 (checksAt)
- scenario: Extend the hidden-source fixture in drop-outcome.test.ts by attaching a destination host whose land hook records calls. siteFor refuses the hidden source, but the helper passes an always-false admission callback to applyDrop. moveNode permits hidden nodes, so the hook runs before admission rolls back the move. The actual drag's plannedDrop rejects the site before attempting a move, so the hook should receive no call.
- evidence: read
- severity: medium
- size: function
- cause: preflight refusal treated as post-move rejection
- confidence: sure

## Affordance layout and dispatch use different strategy states
- where: src/test-utils/dispatch-strategy-affordance.ts:48 (dispatch)
- scenario: A fixture strategy seeds a resize step in initialState and uses the step in layout and its drag hook. Call the helper with a real Store and omit the optional context.state on the first drag. Layout receives the seeded step, but dispatchAffordance receives the original context with no state and skips or computes the wrong patch. A host supplies the same initialized strategy state to both calls.
- evidence: read
- severity: medium
- size: function
- cause: initialized state only forwarded to layout
- confidence: sure

## Copying null-prototype config adds inherited keys
- where: src/test-utils/copy-plain.ts:13 (copyPlain)
- scenario: Use the null-prototype inner options bag from config-check.test.ts as a nested value in a store fixture. The copied bag gains Object.prototype, so reading constructor or checking 'constructor' in the copied options gives a different answer from the original. A captured record should preserve the dictionary's lookup behavior.
- evidence: read
- severity: low
- size: line
- cause: object spread recreates dictionaries with Object.prototype
- confidence: sure

## Packing contract misses incorrect depths on bounded overflow
- where: src/test-utils/pack-contract.ts:79 (expectBoundedLayout)
- scenario: A packer uses z 1 for placed boxes when its bounded pass has rejected at least one item. The shared contract still passes that result because bounded checks cover shape, position, spacing and coverage, while the z 0 assertion runs only on the default scroll result. The roomy bounded comparison also passes because that case rejects no boxes. Bounded results should be checked for the same z 0 invariant.
- evidence: read
- severity: low
- size: line
- cause: depth assertion limited to default scroll fixture
- confidence: sure

## Files read

src/test-utils/capture-trace.ts
src/test-utils/copy-plain.ts
src/test-utils/dispatch-strategy-affordance.ts
src/test-utils/drop-outcome.ts
src/test-utils/fake-clock.ts
src/test-utils/pack-contract.ts
src/test-utils/record-events.ts
src/test-utils/store-state.ts
src/test-utils/strip-rows.ts

<!-- done: 4 findings, files read: 9 -->
