## Renaming strategy state can suppress restoration of an implicit floating position
- where: src/store/replace-slot.ts:86 (captureSlot.transfer)
- scenario: A registered custom floating strategy uses desktop-style implicit cascade positions and keeps a selected child ID in strategy state. Its renameChild updates that ID, and its float hook stores coordinates in placement. Stack an earlier sibling onto the selected window so the replacement's cascade index changes. The replacement inherits no explicit coordinates, and the returned selection state suppresses float placement, so the window jumps. The replacement should keep both the renamed selection and the outgoing window's position.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: design
- cause: any renamed state is treated as proof that floating coordinates were transferred
- confidence: sure

## A replacement node's pending status can report the removed node's lifecycle transition
- where: src/store/transaction.ts:216 (tell)
- scenario: On a throttled store with lifecycle dwell configured, replace a visible node in one transact by unregistering it and registering a fresh node with the same ID. Leave the replacement mounted without sending it a lifecycle event. The old machine's transition to destroyed remains in the ID's dirty mark, so getPending(id) reports the lifecycle machine and its dwell duration for the replacement. Registration bypasses the gate, but the pending status should not attribute a lifecycle transition to the new record.
- evidence: read
- severity: low
- size: function
- cause: machine marks are filtered by state without checking current machine ownership
- confidence: sure

## Files read

src/store/pins.ts
src/store/reads.ts
src/store/replace-slot.ts
src/store/store.ts
src/store/transaction.ts

<!-- done: 2 findings, files read: 5 -->
