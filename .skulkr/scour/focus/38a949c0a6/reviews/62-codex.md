## Navigation skips an open rail rendered by a headless layout during drag
- where: src/focus/strategy-visibility.ts:269 (shownChildren)
- scenario: A headless strip host passes an accepting drag to runStrategyForContainer, opening an empty side rail from its resting extent to 32px. It supplies those placements through GeometrySource.rectOf and omits the optional activeDrag callback, just as an attached host can. Focus projects the resting strip because its drag fallback reads only an attached host. The projected set excludes the rail even though it is currently open, so Next skips it. An explicit activeDrag result of null should still request resting navigation.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/focus/navigable.ts, src/focus/resolve.ts
- size: design
- cause: navigation drag fallback only reads attached hosts
- confidence: sure

## Focus succession ignores the strategy’s slot rename during auto-unsplit
- where: src/focus/strategy-visibility.ts:370 (shownChildren)
- scenario: A host registers a layout that stores the ID of the visible child in strategy state and implements renameChild to transfer that selection. The selected child is an autoUnsplit group containing focused A and focusable B. Removing A projects B into the group’s slot, but runs the parent layout with the old selection, so B fails the successor visibility check. The actual unsplit invokes captureSlot.transfer and renameChild, and renders B in the selected slot after focus has already gone elsewhere or cleared.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: design
- cause: replacement projects the child order but omits the strategy rename
- confidence: sure

## Selecting an assigned tab can discard the state its headless renderer used
- where: src/focus/arrangement.ts:165 (pageStateFor)
- scenario: A headless renderer draws an assigned pager containing a stack wrapper with meaningful inner state, passing that state to runStrategyForContainer while the store's state slot is empty. Calling setActiveChild for a tab on page 1 writes a new pager state built from the empty store slot, so the nested state is lost when the caller renders with the new store state. The arrangement already reads the recorded renderer state to decide page membership, and selecting the tab should preserve the nested state it read.
- evidence: read
- severity: low
- fix: src/store/container.ts
- size: function
- cause: page selection rewrites raw stored state instead of effective renderer state
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 3 findings, files read: 10 -->
