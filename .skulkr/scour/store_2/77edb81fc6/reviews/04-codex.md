## JSON patches silently discard an own `__proto__` data key
- where: src/store/patches.ts:50 (patchPlacement)
- scenario: Pass a bag parsed from `{"__proto__":{"label":"custom"}}` as placement, metadata, or activity patch. These public bags accept custom JSON keys. Assignment to the ordinary change accumulator invokes the prototype setter, leaving no own key for the change check. A patch containing only this key is skipped, and a placement, metadata, or activity patch containing a second changed key can replace the stored bag with one whose prototype was changed instead of storing the custom key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arbitrary dictionary keys assigned through inherited setters
- confidence: sure

## Clearing activity can leave a custom field named `constructor` behind
- where: src/store/patches.ts:111 (setActivity)
- scenario: Set activity to `{ constructor: 'manual' }` and call `setActivity(id, {})`, the documented way to clear it. The removal check finds `constructor` on the empty object's prototype, counts no changes, and leaves the old activity in the store. An ordinary clear should remove the field and emit its removal.
- evidence: read
- severity: low
- fix:
- size: line
- cause: removal check includes inherited keys
- confidence: sure

## A batch move can dissolve a pinned group and then throw before its survivor inherits the pin
- where: src/store/move/settle.ts:42 (settle)
- scenario: Root R has children [A, G], with G pinned at index 1 and set to auto-unsplit. G has children B and C. Move A and B together to a different root. Settling calls unsplit on G while its stored pin is still 1. Unsplit lifts C and removes G, then tries to pin C at 1 in R's one-element order. It throws PinIndexError after the batch move and group destruction. C should inherit the clamped slot 0 and the call should succeed.
- evidence: read
- severity: high
- fix: src/split.ts
- size: function
- cause: coalescing reads inherited pins before removal clamps them
- confidence: sure

## Splitting or stacking moves the wrapper ahead of an earlier group’s surviving pane
- where: src/store/wrap.ts:274 (restoreWrappedSlot)
- scenario: A root's child order is [G, T, D], where G is an auto-unsplit group containing S and U. Split or stack S onto T. G dissolves and places U in its old slot. Slot restoration counts only original predecessor IDs still present, so it drops G from the count and puts the wrapper first, yielding [wrapper, U, D]. U should keep G's slot and the wrapper should take T's slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot restoration counts surviving IDs rather than replacement slots
- confidence: sure

## Wrapping rejects a pane whose empty inner group could safely prune
- where: src/store/wrap.ts:244 (assertWrapKeepsTarget)
- scenario: Target T contains an auto-prune group G with sole child S, plus another pane U. Call splitInto(S, T, ...) or stackNodes(S, T, ...) to put S beside T while leaving U inside T. The preflight rejects because G would prune. G's removal leaves T and U intact, so it should be possible to complete the wrap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preflight treats all inner coalescing as loss of the target
- confidence: sure

## A direct turn-hint write is undone by the pending animation
- where: src/store/turn.ts:57 (tick)
- scenario: Start an animated turn to 90°, advance it, then call setHints(id, { turn: 45 }) or clear the turn hint with undefined. The public patch takes effect until the next tick, when the old turn overwrites it and later commits 90°. A current explicit turn-hint write should supersede the pending turn.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: explicit hint patches leave the animation registered
- confidence: sure

## Equivalent size hints emit changes when their field order differs
- where: src/store/patches.ts:72 (setHints)
- scenario: Set preferredSize to { w: 320, h: 240 }, then pass { h: 240, w: 320 } from a binding rebuilding props. Both describe the same size, but the JSON strings differ. The store replaces the node and emits a hints change despite its documented value comparison.
- evidence: read
- severity: low
- fix:
- size: line
- cause: serialized object order used for value equality
- confidence: sure

## One subscriber’s cleanup also removes another subscription to the same callback
- where: src/store/store.ts:483 (Store.subscribe)
- scenario: Two independently mounted consumers subscribe with the same shared refresh callback. The first consumer's cleanup deletes the callback from the set, so the surviving consumer stops receiving notifications. Each cleanup should dispose its own registration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registrations keyed by callback identity
- confidence: sure

## Restoring held slots can leave a ContainerHost serving a stale order after a move
- where: src/store/move/settle.ts:120 (clampPins)
- scenario: Lay out a strip ordered [X, A, P, B], with P pinned at index 2. A ContainerHost listener that reads layout immediately when notified sees [A, P, B] on node.moved when X leaves. Pin repair then puts P back at index 2, producing [A, B, P]. P's stored index did not change, so repair emits neither a pin-change nor an order event. The host keeps returning the cached intermediate layout until the asynchronous store notification, even after moveNode returns.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/container-host/wire.ts
- size: function
- cause: silent order replacement after synchronous layout invalidation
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

<!-- done: 9 findings, files read: 8 -->
