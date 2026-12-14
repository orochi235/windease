## Free-form patches silently drop an own __proto__ key
- where: src/store/patches.ts:83 (setMeta)
- scenario: Pass a JSON-parsed metadata object with an own "__proto__" field, for example a user label mapped to a string. The assignments to next and changes hit Object.prototype's setter and neither gets an own field. Object.keys(changes) is empty and the update vanishes. The same pattern affects placement, hints and activity patches, including change detection in setActivity. Free-form keys should survive a merge and appear in its event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inherited property setters in dictionary writes
- confidence: sure

## A direct hint update can be overwritten by an earlier turn
- where: src/store/turn.ts:43 (tick)
- scenario: Start turnTo(id, 90, { ms: 300 }), advance one frame, then call setHints(id, { turn: 30 }) to apply a new angle. The next tick interpolates from the old turn's endpoints and eventually commits 90. The newer angle should supersede the pending animation, and history should record the angle actually being replaced.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: direct angle writes leave pending turns active
- confidence: sure

## Wrapping reverses the order of a neighboring group that dissolves
- where: src/store/wrap.ts:274 (restoreWrappedSlot)
- scenario: A parent contains [G, T]. G is an autoUnsplit group containing [source, survivor]. Stack or split source onto T. Moving source out dissolves G and places survivor ahead of the wrapper, but restoreWrappedSlot counts only surviving original IDs before T. G no longer exists, so it places the wrapper at index zero and produces [wrapper, survivor]. The wrapper should replace T after the survivor that inherited G's slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: original slot reconstruction ignores automatic replacements
- confidence: sure

## A single move can record an intermediate undo snapshot before tab activation
- where: src/store/move/settle.ts:42 (settle)
- scenario: Move one of two children out of an autoUnsplit group into a stack with show: 'dropped' whose previous active tab is still present. Follow the undo guide and record both store notifications and transaction ends. The nested unsplit transaction ends after the child has moved but before moveNode calls showArrival. History records the state with the old active tab and then records again when the store notifies after activation. One undo changes only the tab selection and leaves the structural move applied.
- evidence: read
- severity: medium
- fix: src/store/move/move-node.ts
- size: function
- cause: automatic dissolution closes its transaction before the enclosing move settles
- confidence: sure

## Disposing one store subscription removes another registration of the same callback
- where: src/store/store.ts:483 (subscribe)
- scenario: Two independently mounted consumers register the same shared refresh function and keep their respective cleanup callbacks. One consumer unmounts and calls its cleanup. The subscriber set removes the shared function, so the second consumer stops receiving changes despite still being subscribed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subscriptions keyed by callback rather than registration
- confidence: sure

## Equivalent size hints trigger changes when their property order differs
- where: src/store/patches.ts:72 (setHints)
- scenario: Set minSize to { w: 100, h: 60 }, then reconcile a preset that supplies the same dimensions as { h: 60, w: 100 }. JSON.stringify compares the keys in insertion order, so reconciliation replaces the node and emits node.hintsChanged for an unchanged size. The documented value comparison should suppress the redundant update.
- evidence: read
- severity: low
- fix:
- size: line
- cause: order-sensitive serialization used for value equality
- confidence: sure

## Transactions accept async callbacks but end before their awaited mutations
- where: src/store/store.ts:508 (transact)
- scenario: A host calls store.transact(async () => { store.hideNode(a); await savePreferences(); store.hideNode(b); }) to record one undo step. TypeScript accepts the callback. transaction.end fires when the callback returns its promise, so hiding b is a separate undo step. A rejection after the await also bypasses the transaction's threw flag. The synchronous API should reject promise-returning callbacks in its type.
- evidence: read
- severity: low
- fix:
- size: design
- cause: void callback type accepts promises
- confidence: sure

## Files read
src/store/move/settle.ts
src/store/options.ts
src/store/patches.ts
src/store/pins.ts
src/store/reads.ts
src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 7 findings, files read: 8 -->
