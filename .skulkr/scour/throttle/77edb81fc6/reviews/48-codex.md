## An assigned page can publish before its chosen pane's new page assignment
- where: src/throttle/publisher/globals.ts:87 (chosenLinks)
- scenario: Use an assigned pager wrapping a stack with A on page 0, B on page 1, and C on page 2. All three have published visible lifecycle records. In one transaction, set the current page to 2, set the inner stack's activeId to B, patch B's placement to page 2, and move C's placement to page 1. With stagger batch 1 and the parent registered first, the parent publishes page 2 while C is still its only item. The page and B's placement should publish together so the layout goes from A to B without showing C.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: matching visible lifecycle and parent is treated as sufficient for drawing the chosen pane
- confidence: sure

## A stack can flash the wrong tab when only its new active tab is visible in truth
- where: src/throttle/publisher/globals.ts:90 (chosenLinks)
- scenario: Publish an unfocused stack in child order C, A, B with C and A visible, A active, and B hidden. With notifyMs 10 and lifecycle dwell 100, show B, hide A and C, and set activeId to B in one transaction. B is the only visible layout item in truth, so chosenChild returns undefined because the strategy leaves no visible item unplaced. At 10 ms the new configuration publishes on its own and the published stack falls back to C because B is still hidden there. Keep A drawn until the new configuration can draw B.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: sole visible choice is ignored when there are no unplaced visible siblings
- confidence: sure

## Cached publication links survive viewport changes
- where: src/throttle/publisher/globals.ts:54 (publicationLinks)
- scenario: Attach a host using a responsive strategy that draws A below a width breakpoint and B above it when B is visible, leaving the other panes unplaced. Without focus, edit the parent and show previously hidden B with a 100 ms lifecycle dwell. Call getPending(parent) at the narrow viewport, then widen it through ContainerHost.setViewport and call getPending(parent) again before the first flush. The second call returns the unlinked parent's immediate deadline even though B is now the chosen child. If the resize instead happens in an earlier node's throttle.published listener in the same wave, the wave uses that same stale link decision and publishes the parent ahead of B.
- evidence: read
- severity: low
- fix: src/store/store.ts, src/throttle/publisher/state.ts
- size: design
- cause: publication link cache keys omit layout input changes
- confidence: sure

## Files read

src/throttle/clock.ts
src/throttle/index.ts
src/throttle/payloads.ts
src/throttle/policy.ts
src/throttle/publisher/Publisher.ts
src/throttle/publisher/drain.ts
src/throttle/publisher/flush.ts
src/throttle/publisher/gate.ts
src/throttle/publisher/globals.ts
src/throttle/publisher/mark.ts
src/throttle/publisher/state.ts

<!-- done: 3 findings, files read: 11 -->
