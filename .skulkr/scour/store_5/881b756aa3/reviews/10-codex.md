## Configured split refuses a resize-locked source even when it keeps its extent
- where: src/store/wrap.ts:296 (assertSplitAllowed)
- scenario: Drag a pane with `placement.size` and `lock.resize` to a split edge that creates a configured source group. The intent check in src/dnd/DragEngine/accept/intent.ts skips the source resize check for this variant, and splitInto moves the source into its own group without clearing its extent. The split still throws LockedError before creating either group because the commit checks both panes as if it cleared both.
- evidence: read
- severity: medium
- size: line
- cause: extent check ignores the configured source wrapper
- confidence: sure

## A departure hook can move the new wrapper away from the target's slot
- where: src/store/wrap.ts:494 (assertWrapIntact)
- scenario: Split a pane from another root onto a target. The source parent's attached strategy has a depart hook that looks up the departing pane's new parent and routes that group to a third root. The wrapper and both panes keep their identities, so the checks pass and captureSlot.restore silently skips the slot. splitInto succeeds and commits both panes in the third root even though it was asked to replace the target in its original parent.
- evidence: read
- severity: medium
- size: function
- cause: wrapper identity checked without wrapper membership
- confidence: sure

## Creating a wrapped stack overwrites its explicitly configured active tab
- where: src/store/wrap.ts:186 (stackNodes)
- scenario: Register `pageStrategy(stackStrategy)` under `stack` in the store strategy registry. Stack visible pane A onto visible pane B in a strip, with `config: { inner: { activeId: B } }`. The wrapper's stack reads its selection from `inner`, but stackNodes only checks the outer bag. Its forced arrival selection then writes A into `inner.activeId`, discarding the caller's selection of B.
- evidence: read
- severity: medium
- size: function
- cause: explicit selection check reads the outer config only
- confidence: sure

## Stacking rejects a locked float that the new wrapper would leave floating
- where: src/store/wrap.ts:177 (stackNodes)
- scenario: Float A on a desktop with a tear size different from its previous preferred size, retain an authored `placement.floating: true`, and set `lock.resize`. Register `floatingStrategy(stackStrategy)` under `stack` and stack A onto B in a strip. Desktop docking cleanup leaves the authored floating flag, so the new stack would still draw A as a window and skip cleanup. The earlier unconditional source check instead throws LockedError for restoring A's preferred size, even though that restore would never run.
- evidence: read
- severity: medium
- size: function
- cause: source docking validation precedes the decision to dock
- confidence: sure

## A wrap can commit with a pane destroyed during its own move
- where: src/store/wrap.ts:494 (assertWrapIntact)
- scenario: Call non-strict splitInto with the source first. Its old parent's attached depart hook sends `destroy` to the departing pane's lifecycle, as in the move participant tests. That transition leaves the record and its new membership in place. The wrap's checks accept it, move the target into the wrapper, and commit a split with only one drawable pane. The split should refuse and roll back when its source becomes destroyed during filling, just as it refuses a source destroyed before the call.
- evidence: read
- severity: medium
- size: function
- cause: wrap validation checks identity and membership without checking lifecycle
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 5 findings, files read: 4 -->
