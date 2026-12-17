## Host-only drag state can keep an opened collapse rail out of keyboard navigation
- where: src/focus/strategy-visibility.ts:359 (shownChildren)
- scenario: Attach a strip ContainerHost, set its drag to one that opens an empty focusable tray via collapse({ dragTo: 32 }), and navigate with a GeometrySource that supplies rectOf but omits the optional activeDrag. The projection lays out the tray with the host drag, but never marks it as opened by that drag. It drops the still-collapse-marked placement, and isOpenPane rejects the tray before its own host-drag handling can admit it. Providing the same drag through activeDrag makes the tray reachable.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: drag-open exception checks the override instead of the effective drag
- confidence: sure

## A reorder undone within one transaction still produces a move announcement
- where: src/focus/announcer.ts:227 (bindAnnouncer node.reordered listener)
- scenario: Focus Editor in [Editor, Logs], then inside one store.transact reorder Editor to index 1 and back to index 0. Both listeners see the final order. The first compares it to [Editor, Logs] and stays silent, while the second compares it to the intermediate [Logs, Editor] and announces a move to position 1 of 2. No committed position change occurred.
- evidence: read
- severity: medium
- fix: none
- size: design
- cause: per-operation origins compared against the final transaction order
- confidence: sure

## Headless navigation reprojects an assigned page using different state from the renderer
- where: src/focus/strategy-visibility.ts:83 (noteHeadlessStrategy), src/focus/strategy-visibility.ts:399 (shownChildren)
- scenario: A headless renderer uses runStrategyForContainer with an assigned-page strategy and passes its own page-1 state, as the API allows. Only the page-1 pane has a rect. The focus projection keeps the strategy and viewport but seeds fresh state from the items because the store has no persisted state. The freshly seeded page 0 excludes the rendered pane, and F6 finds nothing even though that pane has valid measured geometry.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: authoritative headless projection drops renderer-owned state
- confidence: sure

## Headless focus projection ignores a renderer's child filter
- where: src/focus/strategy-visibility.ts:83 (noteHeadlessStrategy), src/focus/strategy-visibility.ts:342 (shownChildren)
- scenario: Use runStrategyForContainer with a one-slot strip, two visible panes A and B, and includeChild filtering A out. B gets the slot in the result. Only attached hosts supply a filter to shownChildren, so it lays out [A, B], reports only A, and vetoes B's real rect during navigation. The same mismatch can make focus succession choose the filtered-out A.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: design
- cause: headless projection drops the renderer's child filter
- confidence: sure

## A throwing departure hook makes succession ignore a working layout
- where: src/focus/strategy-visibility.ts:400 (shownChildren)
- scenario: An attached custom strategy shows Editor and Notes, with Logs withheld by persisted state. Its depart hook throws when Editor is unregistered. The store keeps that state and commits removal, so Notes remains shown. The focus projection catches the hook error around the entire projection and returns unknown, allowing the first structural neighbor Logs to take focus even though its layout withholds it.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: departure failure discards visibility instead of laying out with retained state
- confidence: sure

## Directional navigation bypasses the strategy recorded by a headless renderer
- where: src/focus/resolve.ts:130 (builtinResolve)
- scenario: Draw a row with runStrategyForContainer and a custom strategy whose navigate returns null for Right. The draw records the strategy for focus visibility. Resolve Right from the first pane with the resulting rects and omit the optional strategies map. The resolver looks only in that map or an attached host, skips the recorded hook, and returns the pane to the right despite the strategy's refusal.
- evidence: read
- severity: low
- fix: src/focus/strategy-visibility.ts
- size: function
- cause: directional strategy lookup omits recorded headless layouts
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 6 findings, files read: 9 -->
