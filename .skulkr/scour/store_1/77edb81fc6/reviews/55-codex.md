## A desktop icon can make a raise change the rank of a window already in front
- where: src/store/focus/focus.ts:137 (raisedRank)
- scenario: In desktop(gridStrategy), register a visible window followed by a visible child with placement.icon set to true. The desktop always paints the window above the icon, but store.raise(window) counts the icon as a same-layer peer and writes rank 1 plus a node.placementChanged event. Raising the window should be a no-op because it already paints in front.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: Desktop rank peers include children in the icon layer
- confidence: sure

## Raising a window in a paged desktop can leave it behind another window
- where: src/store/focus/focus.ts:118 (raiseRankMode)
- scenario: Use pageStrategy(desktopStrategy()) with two overlapping windows on the same page. Use the desktop Depth control to give B rank 1, then call store.raise(A). The strategy name is page(desktop), so the store tries a childOrder reorder. The inner desktop still sorts B over A by rank regardless of the new order. A should come to the front with its position and childOrder preserved, as in an unwrapped desktop.
- evidence: read
- severity: medium
- fix: src/layout/page.ts, src/layout/desktop/strategy.ts
- size: function
- cause: Desktop detection checks only the outer strategy name
- confidence: sure

## A lifecycle-based child filter prevents a newly shown tab from being selected on arrival
- where: src/store/container.ts:175 (selectArrival)
- scenario: Attach a stack host with show: 'dropped' and includeChild set to child => child.lifecycle.state === 'visible'. After initial population, register B and call showNode(B), the normal two-step registration flow. The filter rejects B while registerNode evaluates its arrival because B is still mounted. After showNode the stack includes B, but the original tab remains active. The equivalent move of an already visible B does select it.
- evidence: read
- severity: low
- fix: src/store/lifecycle.ts
- size: function
- cause: Arrival eligibility is decided before the mounted child becomes visible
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

<!-- done: 3 findings, files read: 8 -->
