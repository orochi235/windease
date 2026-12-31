## The rotated width contract passes if the packer places nothing
- where: src/test-utils/pack-contract.ts:331 (describePackContract)
- scenario: A shelf, column, or skyline regression returns empty placements, an empty rotation channel map, and all 40 box IDs in unplaced for the unbounded rotate-and-gap fixture. The shared layout checker accepts that partition and the width loop checks zero rects, so this case passes despite losing every box that fits.
- evidence: read
- severity: medium
- size: line
- cause: missing placement count before bounds loop
- confidence: sure

## The packing contract rejects a valid justified item with an explicit aspect
- where: src/test-utils/pack-contract.ts:102 (expectPackLayout)
- scenario: Use the contract's scaled-geometry checker on justified's documented item `{ id: 'photo', hints: { aspect: 2 } }`. Justified places a 2:1 rect, but the checker fails because neither natural nor preferred size exists. If the item also has a square preferred size, the checker instead demands a square rect even though the explicit aspect takes precedence.
- evidence: read
- severity: low
- size: function
- cause: scaling oracle derives shape only from dimensions
- confidence: sure

## The packing contract treats a zero measurement as usable geometry
- where: src/test-utils/pack-contract.ts:102 (expectPackLayout)
- scenario: A pane whose measured box is initially 0×0 and whose preferred size is 90×60 is placed at its preferred size under shelf, column, or skyline. Extending the measured-size contract case to exercise that fallback fails because the oracle takes the present zero measurement and expects a 0×0 rect.
- evidence: read
- severity: low
- size: function
- cause: nullish fallback ignores whether the measured size is usable
- confidence: sure

## Rollback snapshots miss the identity that keeps a strategy installation current
- where: src/test-utils/store-state.ts:32 (captureStoreMachineIdentities)
- scenario: A rollback test captures a container with a held strategy guard, switches the strategy inside a failed transaction, then compares both snapshot helpers. If rollback restores the node and machine records but leaves the new strategy installation token, both comparisons still pass, while the previously valid guard now refuses dispatches. The installation tokens need identity comparison just as the machine attachments do.
- evidence: read
- severity: medium
- size: function
- cause: installation identities omitted from rollback comparison
- confidence: sure

## The event recorder snapshots a reused payload after it has changed
- where: src/test-utils/record-events.ts:30 (recordEvents)
- scenario: Extend the recorder's direct node.reordered emission fixture by emitting inside store.transact. Emit a typed payload with toIndex 1, set its toIndex to 2, and emit the same object again before returning. The recorder logs 2 twice because its first copy runs at delivery after the outer transaction commits. A recorder of emitted values should preserve 1 and 2, and still omit both if the transaction rolls back.
- evidence: read
- severity: low
- fix: src/store/events.ts
- size: design
- cause: payload copy occurs at delivery rather than enqueue
- confidence: sure

## A refused placement batch can leave a direct dispatch's config write committed
- where: src/test-utils/dispatch-strategy-affordance.ts:59 (dispatch)
- scenario: Use the real-store seam fixture with a hook that writes { gap: 10 } and returns a paired resize whose second pane has already moved to another parent. applyPlacements refuses the batch because the pane no longer belongs to the parent, but dispatch ignores the refusal, so the gap changes and a config event is delivered. ContainerHost rolls back that config write when it receives the same placement refusal.
- evidence: read
- severity: medium
- size: function
- cause: ignored placement-refusal result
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
<!-- done: 6 findings, files read: 9 -->
