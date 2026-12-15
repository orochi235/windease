## A transaction-begin clock tick can lose an immediate retarget
- where: src/store/turn.ts:27 (turnTo)
- scenario: Start a 100 ms turn to 90°, drive its first tick, then call turnTo(id, 45) to set 45° immediately. A transaction.begin listener synchronizes the animation clock at 100 ms. That tick commits the old 90° turn inside the transaction and deletes its pending entry. The outer instant retarget finds the entry gone and leaves the card at 90° instead of 45°.
- evidence: read
- severity: low
- fix:
- size: function
- cause: The instant retarget leaves the superseded turn eligible to complete while announcing its transaction.
- confidence: sure

## Restoring an unpinned wrapper can move it past a trailing sibling
- where: src/store/wrap.ts:627 (restoreWrappedSlot)
- scenario: In a row ordered [source, A, pinned, target, B], hold pinned at index 2 and stack source onto the unpinned target. After both panes leave, pin preservation can already give [A, wrapper, pinned, B]. Slot restoration counts A and pinned as two surviving predecessors, asks for index 2, and routes the wrapper around the pin to index 3. The result is [A, B, pinned, wrapper], putting B ahead of the slot it originally followed even though [A, wrapper, pinned, B] satisfies the pin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Counts pinned predecessors toward a physical index even when their held positions have shifted relative to the replacement.
- confidence: sure

## Destroying a wrapper as it becomes visible leaves a failed wrap in the tree
- where: src/store/wrap.ts:247 (stackNodes); src/store/wrap.ts:442 (splitInto)
- scenario: A lifecycle observer rejects a proposed wrapper by sending its lifecycle destroy event when it first becomes visible. The registration helper checks for destruction before showNode, then the wrap continues with the retained destroyed wrapper. The first move rejects its destroyed destination after the wrapper was inserted and possibly reordered and selected. The rejected operation should leave the panes and their original parent slot intact.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: Wrapper viability is checked before the visible transition that can invalidate it.
- confidence: sure

## A float replacement hook can throw after the wrapper has been installed
- where: src/store/wrap.ts:246 (stackNodes); src/store/wrap.ts:441 (splitInto)
- scenario: A custom float strategy derives replacement state from a saved position and throws when the incumbent's position is missing. The early calculation succeeds. A node.registered listener resets the old parent's position table when the wrapper registers. Slot replacement sees the changed state and calls the hook a second time, now throwing after the wrapper has been registered, shown, and potentially selected. The caller is left with an empty wrapper alongside both original panes.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: Fallible slot preparation is repeated after structural writes.
- confidence: sure

## Strict split can commit panes that no longer fit its validated extent
- where: src/store/wrap.ts:381 (splitInto)
- scenario: Split two visible panes with 100 px minimum widths into a 250 px slot with strict sizing. A node.registered listener sets one pane's minimum width to 200 px when the new group registers, using the supported setHints API. Both checks have already passed, and the split moves both panes even though their updated 300 px floor cannot fit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: Strict fit is checked before synchronous wrapper announcements that can change the input geometry.
- confidence: sure

## New-stack config accepts an active tab and silently discards it
- where: src/store/wrap.ts:211 (stackNodes)
- scenario: A store caller asks to stack a secondary panel onto a primary panel with config: { activeId: primaryId, headerSize: 28 }, using the same activeId option supported by stack configuration. The header size is applied, but the new stack always initially shows the secondary panel. The documented config seed should either apply the selection or reject that key in its type if initial selection belongs to the operation.
- evidence: read
- severity: low
- fix: src/store/store.ts, README.md
- size: design
- cause: Stack creation takes a generic configuration bag and strips one supported stack key.
- confidence: sure

## Files read
src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 6 findings, files read: 3 -->
