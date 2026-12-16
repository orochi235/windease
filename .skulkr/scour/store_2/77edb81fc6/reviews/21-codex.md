## Rehome can throw after deleting JSX-owned children
- where: src/store/lifecycle.ts:217 (unregisterNode)
- scenario: A zone with `rehome` unmounts with one JSX-owned child and one retained pane. An observer destroys the destination's lifecycle when the retained pane enters transit `releasing`. The owned child has already been unregistered, then `moveNodes` throws at its destination recheck and leaves the zone and retained pane registered. Rehome needs to finish the teardown or refuse before removing any child.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/move/move-nodes.ts
- size: design
- cause: irreversible child teardown precedes callback-sensitive move validation
- confidence: sure

## A provisional wrapper overrides an explicit request to keep the current tab
- where: src/store/lifecycle.ts:254 (registerVisibleWrapper)
- scenario: A stack with `show: 'dropped'` contains selected tab A plus B and C. Split B and C into a wrapper. A `node.registered` listener for that wrapper calls `setActiveChild(stack, A)` to keep A selected. The delayed wrapper activation compares the active ID by value, treats the explicit write as no change, and selects the wrapper. Ordinary registration and move observers can keep a selection with this same call.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts, src/store/container.ts
- size: function
- cause: wrapper activation checks the selected ID without tracking selection writes
- confidence: sure

## A claiming listener's explicit tab selection is overwritten by the arriving tab
- where: src/store/move/move-node.ts:133 (moveOne), src/store/move/move-nodes.ts:200 (moveNodes)
- scenario: Move a visible pane into a stack with `show: 'dropped'`. A `node.transitioned` listener for transit `claiming` selects a different resident tab with `setActiveChild`. The move captures its selection guard after that write, then activates the arriving pane over the listener's choice. The same selection write in a `node.moved` listener is preserved.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts, src/store/move/move-nodes.ts
- size: line
- cause: selection guard captured after claiming observers run
- confidence: sure

## Automatic unsplit can fail a move after its membership has committed
- where: src/store/move/move-node.ts:141 (moveOne), src/store/move/move-nodes.ts:246 (moveNodes)
- scenario: Move one of two panes from an `autoUnsplit` group to a different root. During the ensuing promotion of the survivor, a transit `releasing` listener destroys the original group's parent via its lifecycle machine. The release check refuses the promotion, and the exception escapes the original move even though the first pane has already arrived at its destination. The committed move should finish with the optional promotion skipped, or fail before committing.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: callback-sensitive automatic promotion propagates a refusal after the initiating mutation
- confidence: sure

## Files read

src/store/focus/succession.ts
src/store/index.ts
src/store/lifecycle.ts
src/store/move/arrival-config.ts
src/store/move/move-node.ts
src/store/move/move-nodes.ts
src/store/move/order.ts

<!-- done: 4 findings, files read: 7 -->
