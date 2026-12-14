## Stacking into an existing stack can dissolve it before activation and throw after moving the source
- where: src/store/wrap.ts:108 (stackNodes)
- scenario: A nested autoUnsplit stack P has one tab G, an autoPrune container whose only child is S. Call stackNodes(S, G, …). Moving S into P empties and prunes G, then autoUnsplit lifts S out of P and destroys P. The following activeId write throws for missing P after the move and both removals. The composite should account for coalescing before it mutates.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: function
- cause: existing-stack path assumes the destination survives settle
- confidence: sure

## Explicit turn hint edits during animation are overwritten and omitted from history
- where: src/store/turn.ts:50 (tick)
- scenario: Begin a turn from 0° to 90°, tick it halfway, then setHints(id, { turn: 180 }) from a declarative prop update. The next tick resumes the old animation and ultimately replaces 180° with 90°. The history snapshot taken in response to the explicit edit still reads the original committed 0° through getCommittedTurn while the stale pending turn exists, so the edit cannot be recovered from history.
- evidence: read
- severity: medium
- fix: src/store/patches.ts
- size: function
- cause: direct hint edits leave the pending turn and its committed baseline intact
- confidence: sure

## Metadata and placement silently drop the JSON key __proto__
- where: src/store/patches.ts:50 (patchPlacement), src/store/patches.ts:96 (setMeta), src/store/patches.ts:142 (patchActivity)
- scenario: Forward an ordinary JSON dictionary containing an own "__proto__" key, for example metadata indexed by a user-provided name, through setMeta or patchPlacement, or call setPlacement(id, '__proto__', value). Assignment on the copied bag invokes the inherited prototype setter, and recording that key in changes also invokes the setter. A patch containing only this key reports no change and is discarded instead of storing the supplied own property.
- evidence: read
- severity: low
- fix:
- size: function
- cause: merge and change tracking use inherited properties as dictionary entries
- confidence: sure

## A pin clamped from a deleted slot can take the wrapper's inherited slot
- where: src/store/wrap.ts:275 (restoreWrappedSlot)
- scenario: The outer order is [source, free, onto, tail], with onto pinned at 2 and tail pinned at 3. Stack or split source onto onto. While the wrapper is still unpinned, the final removal shrinks the outer order to three and clamps tail to 2. The wrapper is then routed around tail and pinned at 1, even though onto's held slot 2 still exists and the operation promises to transfer that slot to the wrapper.
- evidence: read
- severity: medium
- fix: src/store/move/settle.ts
- size: design
- cause: wrapper takes its pin after intermediate removal settlement
- confidence: sure

## Wrapping jumps ahead of a preceding group that dissolves during the move
- where: src/store/wrap.ts:274 (restoreWrappedSlot)
- scenario: An outer strip contains [G, target, other]. G is an autoUnsplit group containing source and survivor. Stack source onto target. Moving source out replaces G with survivor at its slot. The wrapper's slot calculation counts only original IDs still present, dropping G from the prefix and giving [wrapper, survivor, other] instead of [survivor, wrapper, other].
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot reconstruction loses substitutions made by autoUnsplit
- confidence: sure

## Equivalent hint objects with different key order trigger a layout change
- where: src/store/patches.ts:72 (setHints)
- scenario: Set minSize to { w: 120, h: 80 }, then patch with { h: 80, w: 120 }, for example after changing whether form values or defaults are spread first. Both requests have the same dimensions, but their JSON strings differ, so the store replaces the node and emits node.hintsChanged despite the public value-equality contract.
- evidence: read
- severity: low
- fix:
- size: line
- cause: serialized property order is treated as part of the hint value
- confidence: sure

## Synchronous callback APIs accept async callbacks and end their scope at the first await
- where: src/store/store.ts:508 (transact), src/store/store.ts:396 (withLocksSuspended)
- scenario: An async editor command mutates one pane, awaits a host confirmation or load, and mutates a second pane inside store.transact(async () => …). The signature accepts it, but transaction.end fires before the second mutation and the caller receives no promise to await. Likewise, an async withLocksSuspended callback attempting a forced move after awaiting has already lost the override. The synchronous callback types should reject promise-returning callbacks.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: callback return types allow promises in synchronous scopes
- confidence: sure

## Tabs registered by the stack's registration listener overwrite its declared active tab
- where: src/store/move/settle.ts:176 (showArrival)
- scenario: A node.registered listener populates a newly registered stack with tabs A and B in that order, with config { show: 'dropped', activeId: 'A' }. Registration emits before markPopulating, so both children are treated as later arrivals and B becomes active. Registering the same tabs immediately after registerNode returns preserves A, even though both paths populate the stack in the same task.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: line
- cause: population marker is installed after dispatching the registration event
- confidence: sure

## Clearing activity can retain a key inherited by the replacement bag
- where: src/store/patches.ts:111 (setActivity)
- scenario: Store an activity dictionary with a JSON key named "constructor", then clear it with setActivity(id, {}). The in-check finds Object.prototype.constructor in the empty replacement, sees no changes, and leaves the old entry and record in place instead of clearing the bag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: replacement presence check includes inherited keys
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
