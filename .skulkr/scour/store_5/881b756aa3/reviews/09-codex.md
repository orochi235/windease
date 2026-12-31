## A configured split source wrapper is rejected when the source has a resize-locked extent
- where: src/store/wrap.ts:297 (assertSplitAllowed)
- scenario: Give the dragged pane a fixed placement size and lock.resize, then split onto another pane in a container configured with drop.wrap. Drag admission explicitly exempts this source from the extent check because it gets its own wrapper, but the store still checks it and throws LockedError. The pane should enter the configured wrapper with its locked extent intact.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: the configured-wrapper path validates and clears source extents as if the source were a direct split pane
- confidence: sure

## A departure hook can relocate a new wrapper before it fills
- where: src/store/wrap.ts:494 (assertWrapIntact)
- scenario: Split a pane from a separate container onto a target in a root row. In the source container's strategy depart hook, move the newly created split wrapper to another root. The wrapper keeps its lifecycle identity, so the integrity check passes, the slot restoration skips the relocated wrapper, and splitInto returns with both panes in the other root. The wrap should roll back when the hook invalidates the destination slot.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: wrapper validation checks identity and pane membership without checking the wrapper's parent
- confidence: sure

## A new stack can refuse a locked floating pane even when it would keep the pane floating
- where: src/store/wrap.ts:177 (stackNodes)
- scenario: Register desktopStrategy(stackStrategy) under the new wrapper's stack strategy ID. Float an ordinary window into a desktop with a new preferred size, then set lock.resize on the window. Stack it onto a pane in a separate strip. The destination wrapper would keep the ordinary window in its desktop layer, so docksInNewStack would leave its float metadata and preferred size alone. The unconditional source preflight still checks whether it may restore the old size and throws LockedError.
- evidence: read
- severity: medium
- fix: src/store/wrap.ts
- size: function
- cause: source float cleanup is validated before deciding whether the new wrapper will perform it
- confidence: sure

## Files read

src/store/turn.ts
src/store/view.ts
src/store/wrap.ts
src/store/write.ts

<!-- done: 3 findings, files read: 4 -->
