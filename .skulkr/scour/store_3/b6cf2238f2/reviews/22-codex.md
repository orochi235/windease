## Destroying a wrapper as it becomes visible leaves a failed wrap in the tree
- where: src/store/wrap.ts:228 (stackNodes), src/store/wrap.ts:388 (splitInto)
- scenario: A synchronous node.transitioned listener sends destroy to the newly generated wrapper on its transition to visible. This uses the same public lifecycle operation as the existing registration-veto test. The visibility helper checks for destruction before show, so the operation proceeds to reorder the dead wrapper and can redirect the parent's zoom or active tab to it. The first move then throws move-destroyed-parent. The dead wrapper and any changed selection survive the failed transaction. A wrapper rejected at visibility should be removed before the operation touches either pane or transfers selection.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: provisional wrapper checked before visibility observers run
- confidence: sure

## A strict split can discard the measured width of the slot it validated
- where: src/store/wrap.ts:386 (splitInto)
- scenario: In an 800px horizontal strip with fill: false and defaultItemSize: 300, a headless host measures a content-sized target at 500px beside a hintless sibling. Split the target horizontally with an external pane, a strict width of 500px and a 220px minimum per pane, and pass the measured target size in strict.naturalSizes. The new wrapper has a new id and no measurement of its own. The call to replacementSizingHints omits strict, so it copies content sizing without seeding the measured preferred width. The parent sizes the wrapper at the 300px default, below the 440px the accepted split requires. The ordinary split path passes strict when building the same replacement hints.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: strict measurements dropped while building replacement hints
- confidence: likely

## A wrapper can write the outgoing floating strategy's state into its replacement
- where: src/store/wrap.ts:246 (stackNodes), src/store/wrap.ts:441 (splitInto)
- scenario: Wrap a floating pane whose parent uses floatingStrategy and has a saved position for the pane. In the wrapper's node.registered listener, switch that parent to strip with setStrategy. The swap clears the old state, but the pending floating.replaceSlot callback interprets the cleared state using the old strategy and writes a floating position map back into container.state. The strip's initial state has now been replaced with state from the strategy that just left. The selection transfer checks the live strategy before writing, while this slot transfer uses the captured strategy.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: deferred float slot transfer has no strategy identity check
- confidence: sure

## A custom float slot hook can throw after wrap registration
- where: src/store/wrap.ts:246 (stackNodes), src/store/wrap.ts:441 (splitInto)
- scenario: A custom float strategy's replace hook accepts the original viewport state. A node.registered observer resets the parent's state for a different workspace, whose state has no position for the old pane. The initial prepareFloatWrap call succeeds, but replaceSlot calls the hook again with the new state. If the hook reports the missing position by throwing, the wrapper has already been registered, shown and possibly reordered, and the parent may already point at it. The original panes remain in their previous parents and the incomplete wrapper survives.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: fallible float hook replay after the first mutation
- confidence: sure

## Files read

src/store/store.ts
src/store/turn.ts
src/store/wrap.ts

<!-- done: 4 findings, files read: 3 -->
