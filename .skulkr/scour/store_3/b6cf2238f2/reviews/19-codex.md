## A newly created stack silently discards the caller's initial active tab
- where: src/store/wrap.ts:211 (stackNodes)
- scenario: Stack two visible siblings with `config: { activeId: ontoId }` and no `show` override → the wrapper discards the selection and activates the source through the explicit stacked-arrival path. The public method says the config seeds a newly created stack, so it should show the supplied onto tab.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: unconditional removal of activeId from new-stack config
- confidence: sure

## A float hook can throw after a stack or split wrapper has already been inserted
- where: src/store/wrap.ts:246 (stackNodes), src/store/wrap.ts:441 (splitInto)
- scenario: A custom floating strategy's replacement hook accepts its current state but throws on an unsupported mode. A synchronous `node.registered` observer initializes that mode with `setContainerState` when the wrapper appears, which the structural guard permits. The deferred `replaceSlot` reruns the hook against that state and throws, leaving an empty wrapper in the old parent and both panes in their original locations. A rejected wrap should leave the tree intact.
- evidence: read
- severity: low
- fix: src/tear.ts
- size: function
- cause: fallible float slot recomputation after structural writes
- confidence: sure

## Destroying a provisional wrapper as it becomes visible leaves it in the parent order
- where: src/store/wrap.ts:227 (stackNodes), src/store/wrap.ts:388 (splitInto)
- scenario: Use the same lifecycle rejection exercised by the wrapper registration tests, but have a `node.transitioned` observer send `destroy` when the new wrapper becomes visible. The registration helper checks survival before calling `showNode`, so wrapping proceeds until `moveNode` refuses the destroyed destination. The destroyed wrapper remains registered in the original parent order. The rejected wrapper should be removed before attempting to move either pane.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: function
- cause: wrapper survival checked before the last synchronous lifecycle callback
- confidence: sure

## Wrapping can fail halfway through when the source's automatic promotion targets a destroyed container
- where: src/store/wrap.ts:83 (assertWrapAllowed), src/store/wrap.ts:493 (moveIntoWrapper)
- scenario: Keep a root record after sending its lifecycle `destroy`, as in the retained-destroyed-parent tests. A nested autoUnsplit group under that root still holds two panes. Split one pane out onto a pane in a separate live root. The wrapper is inserted and the source is moved into it, then automatic unsplit tries to promote the remaining pane into the destroyed root and throws `move-destroyed-parent`. The split should leave the original tree intact on rejection or complete without promoting into the destroyed root.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: function
- cause: unchecked destination of automatic promotion during wrapper fill
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 4 findings, files read: 3 -->
