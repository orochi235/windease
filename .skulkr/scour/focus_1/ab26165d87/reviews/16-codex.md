## An earlier resize makes a round trip to the same slot sound like a move
- where: src/focus/announcer.ts:229 (bindAnnouncer)
- scenario: In a measured horizontal strip with Editor and Logs at 100px each, focus Editor. Set Logs' placement width to 0, then in the same synchronous turn move Editor to another container and back to its original index in one transaction. The saved source order and parent are from after the resize, but the old peer projection restores Logs' 100px width from before the resize. The trip announces Editor at position 1 of 1 even though Editor was already 1 of 1 at departure.
- evidence: read
- severity: low
- fix: src/focus/revealed.ts
- size: function
- cause: placement history and source order come from different points in the burst
- confidence: sure

## Selecting a tab on another flowed page leaves the old tab on screen
- where: src/focus/arrangement.ts:359 (pageStateFor)
- scenario: Mount pageStrategy(stackStrategy) with mode 'flowed' and two visible tabs. Each tab gets its own page because a stack reports every inactive item as unplaced. From page 0 call store.setActiveChild with the second tab. The selection writes inner.activeId, but pageStateFor returns the existing page state, so the first tab stays on screen and the selected tab remains withheld.
- evidence: read
- severity: medium
- fix: src/store/container.ts, src/layout/page/paginate.ts
- size: function
- cause: tab selection only resolves assigned pages
- confidence: sure

## Arrow navigation can select a pane drawn only in a different view
- where: src/focus/resolve.ts:206 (builtinResolve)
- scenario: Attach two measured ContainerHosts to the same parent. The source host's custom strategy draws A and C and reports B unplaced at its narrow viewport, but its navigate hook proposes B as the next item and leaves visibility validation to the resolver. The wider host draws B. Resolve Right from A with sourceHost set to the narrow host and geometry measured from that view. The hook's answer passes the item check, then the strategy-target check treats B as open using the wider host's layout even though B has no rectangle in the navigating view. The resolver returns B instead of falling back to the measured C.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts, src/showing.ts
- size: function
- cause: strategy overrides use the source host to choose candidates and merged host visibility to validate them
- confidence: sure

## Files read
src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
<!-- done: 3 findings, files read: 8 -->
