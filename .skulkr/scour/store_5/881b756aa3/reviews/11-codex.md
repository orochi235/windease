## A split drop with a source wrapper refuses a resize-locked source with a fixed extent
- where: src/store/wrap.ts:296 (assertSplitAllowed)
- scenario: Drag a pane with placement.size and lock.resize onto a split target whose drop.wrap names a different strategy. The intent check exempts the source from the extent-clear rule when it will land inside its own wrapper, but running the split in the drop trial or calling dropSplit reaches this check and throws LockedError. With the lock removed, the split clears the source's size during the temporary move into the outer strip before putting it in the inner wrapper. The inner wrapper should receive the pane with its authored extent intact, subject to any separately validated docking cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the wrapped source is validated and moved as a direct child of the split strip
- confidence: sure

## A departure hook can move a new wrapper out of the target slot and the wrap still succeeds
- where: src/store/wrap.ts:487 (assertWrapIntact)
- scenario: Stack a source from one root onto a pinned pane in another root. Give the source parent a strategy depart hook that moves the newly registered wrapper from the target root to a third root when the source leaves. The onto-pane is already in the wrapper at this point. Both panes still have the same wrapper as their parent, so validation passes. Slot restoration skips the wrapper because it left the original parent, and stackNodes commits with the pinned slot vacated and both panes in the third root. The operation should reject and roll back a hook that invalidates the promised replacement slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrap validation checks wrapper identity and pane memberships without checking where the wrapper landed
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 2 findings, files read: 4 -->
