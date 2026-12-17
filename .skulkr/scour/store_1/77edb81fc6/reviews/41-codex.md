## A second stack can lose its initial build window to the first stack's cleanup
- where: src/store/container.ts:123 (markPopulating)
- scenario: Queue a microtask that first queues B's child registrations and then registers stack B with `show: 'dropped'` and declared `activeId: b1`. Before that microtask runs, register stack A synchronously. A's cleanup is already queued when B registers, so it clears both stack IDs before b1 and b2 register. B selects b2 on arrival even though the child registrations were queued before B registered and should be part of its initial build.
- evidence: read
- severity: medium
- fix: src/store/write.ts
- size: function
- cause: shared cleanup deadline for all populating containers
- confidence: sure

## Clearing a stack's config with undefined misses the active-selection change
- where: src/store/container.ts:109 (writeContainerConfig)
- scenario: A move into a stack configured with `{show: 'dropped', activeId: 'a'}` runs a strategy land hook that resets the config with `updateContainerConfig(id, undefined)`, then reinstates only `{show: 'dropped'}`. The explicit reset should supersede the in-flight arrival selection. Instead `effectiveStack` treats the passed undefined as a request to read the old config for both the patch and the next value. The reset leaves the selection token unchanged, so arrival writes its own active ID over the host's reset to default selection.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: default config argument conflates undefined replacement with omitted argument
- confidence: sure

## A policy can queue a close request that changes the store after the policy guard ends
- where: src/store/events.ts:236 (StoreEmitter's emit-around implementation)
- scenario: A successor policy handling a hide calls the public `requestClose(store, otherPane)` for a visible unlocked pane, then returns undefined. With a normal close listener that unregisters the requested pane, the emitter queues the request without checking the active policy. The listener runs after commit, outside the policy guard, and removes the other pane. The policy's attempt to cause a store change should be refused before the request enters the queue.
- evidence: read
- severity: medium
- fix: src/close.ts
- size: function
- cause: event requests bypass the policy-mutation guard
- confidence: sure

## Raising the top visible flow pane writes a new rank when a hidden sibling ranks higher
- where: src/store/focus/focus.ts:105 (raisedRank)
- scenario: A flow parent has visible panes b and a in that order. Raise b and then hide it. Calling `raise(a)` now writes a new rank and emits a placement change even though a already paints on top. React computes flow paint depths only over visible panes, so there is no visible raise to commit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: top-pane check includes hidden siblings
- confidence: sure

## Nested departures can leave focus empty by choosing a pane already being removed
- where: src/store/focus/succession.ts:71 (succeedFocus)
- scenario: A visible flow parent has children B, A, C in that order. A is a container with children D and E, and D is focused. Unregistering A hands focus to C or B. In the attached strategy's depart hook for D, unregister that newly focused sibling, and have the successor policy return E for that nested removal. E is still visible and outside the nested removal's scope, so the policy answer passes validation. The focus handoff refuses E because A is already in the departure stack, and succession leaves focus empty despite the surviving sibling being eligible.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: successor validation and selection omit disjoint pending departures
- confidence: likely

## A host attached during delivery settles a removal it never observed
- where: src/store/changes.ts:39 (ChangeChannel.settled)
- scenario: A `node.unregistered` listener registers a replacement with the same ID, constructs a fresh ContainerHost, and registers placement control for the replacement. After the listener returns, the channel invokes settled on the new host even though it did not exist when the old node's removal was reported. The host's removal cleanup deletes the replacement's control, so the next resize writes to the store instead of calling its owner. Settlement needs to follow the watchers that saw the corresponding change.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/container-host/wire.ts
- size: function
- cause: settlement iterates current watchers without matching the change's watchers
- confidence: sure

## Files read

src/store/changes.ts
src/store/container.ts
src/store/core.ts
src/store/events.ts
src/store/fallback.ts
src/store/focus/focus.ts
src/store/focus/succession.ts
src/store/index.ts

<!-- done: 6 findings, files read: 8 -->
