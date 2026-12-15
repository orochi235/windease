## A stack can activate a destroyed node as a dropped child
- where: src/store/move/settle.ts:218 (showArrival)
- scenario: Move a pane into a stack with show: 'dropped' that is showing its second tab. A node.moved listener destroys the arrival through its public lifecycle machine. The arrival remains registered but cannot be shown. showArrival selects it anyway, so the stack falls back to its first visible tab and loses the user's valid selection.
- evidence: read
- severity: low
- fix: src/store/move/settle.ts
- size: line
- cause: arrival eligibility excludes hidden but includes destroyed
- confidence: sure

## A root ID snapshot changes in place when a root is added or removed
- where: src/store/store.ts:134 (Store.rootIds)
- scenario: With the default unthrottled Store, subscribe using useSyncExternalStore(store.subscribe, () => store.rootIds) to render the root IDs. Register or unregister a root. The underlying array is changed with push or splice, so React compares the same reference and skips the render even though the set of roots changed. A previously captured root list also changes retroactively.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: line
- cause: published snapshot aliases a mutable root list
- confidence: sure

## A split clears sizing written for the new strip by a move listener
- where: src/store/wrap.ts:357 (splitInto)
- scenario: A node.moved listener applies size: { w: 140 } to a pane when it arrives in a newly created horizontal strip. splitInto announces both arrivals before clearing each pane's old size and share, so it erases the listener's new width and observers see the old parent's widths at arrival. Old sizing should be cleared before the arrival notification so a listener can set sizing for the new parent.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: departure sizing cleanup runs after arrival notification
- confidence: sure

## Stacking can overwrite the tab selected by an arrival observer
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: Drop a panel onto an existing stack whose show policy is dropped. The move activates the arrival and emits container.configChanged. A listener to that event calls setActiveChild to keep an editor tab visible. After the move returns, stackNodes unconditionally sets activeId to the dropped panel again. A plain move into the same stack honors that listener's selection.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: duplicate activation after the arrival policy has notified listeners
- confidence: sure

## The frame event can arrive after the frame has already been superseded
- where: src/store/turn.ts:95 (publishTurnFrame)
- scenario: With throttling, start a turn and advance to its first changed frame. A throttle.pending listener for that node calls setHints to override its turn angle. The override cancels the animation and emits node.hintsChanged, then the outer tick emits turn.frame for the discarded angle. A listener reading truth on turn.frame sees the committed override and receives a frame notification after the turn has ended.
- evidence: read
- severity: low
- fix: src/store/turn.ts
- size: function
- cause: pending listeners run before the frame is announced
- confidence: sure

## Stacking can throw after the destination stack has dissolved
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: A nested stack has autoUnsplit off and holds one autoPrune group, which contains the source pane. Stack the pane onto that group. A node.moved listener observing the pane enter the stack enables autoUnsplit on the stack. The move finishes by pruning the emptied group and dissolving the now-single-child stack. stackNodes then writes activeId to the deleted stack and throws after the pane has moved and both groups have been destroyed.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: final activation assumes the destination survived structural settlement
- confidence: sure

## Stacking a hidden pane into an existing stack displaces the visible selection
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: A stack has visible tabs A and B and is showing B. Call stackNodes with a hidden pane from another parent and either tab as the target. The existing-stack path sets activeId to the hidden pane even though the ordinary arrival policy skipped it. The layout cannot display that pane and falls back to A. Moving a hidden pane into the stack should leave B selected.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: line
- cause: explicit stack activation skips lifecycle eligibility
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
