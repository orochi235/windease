## Selecting a flowed tab can leave it on an undisplayed page when hosts use separate strategy instances
- where: src/focus/arrangement.ts:401 (pageStateFor)
- scenario: Attach two hosts to a flowed stack. The older host admits both tabs and the newer one admits only the first. Each registers its own instance of pageStrategy(stackStrategy) under the same key. setActiveChild accepts the second tab through the older host, but pageStateFor rejects that host's inputs because its strategy instance differs. It then searches the newer host's items, which omit the second tab, and updates activeId without changing the page. The host that can draw the second tab stays on the first page.
- evidence: read
- severity: medium
- size: function
- cause: host admission allows equivalent arrangements but alternate-host pagination requires strategy object identity
- confidence: sure

## An unplaced pane can still serve as the origin for arrow navigation
- where: src/focus/resolve.ts:49 (directional)
- scenario: A canvas host with a custom, unhosted layout switches pages. It retains the old focused pane's last rectangle and reports isPlaced(oldPane) as false, which GeometrySource allows independently of rectOf. The store cannot infer page visibility from that strategy, so isNavigationFocusable accepts the source and directional ranks other panes from its old rectangle. Arrow navigation should refuse the absent origin just as it does when the tree itself identifies a pane on the previous page.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: directional source validation omits explicit geometry exclusion
- confidence: sure

## F6 ignores explicit child order in a flow container while waiting for fresh geometry
- where: src/focus/resolve.ts:168 (cycleOrder)
- scenario: A flow container with raise: 'focus' registers A, B, and C, then the host sets its child order to C, A, B. While its geometry source dates the pre-reorder boxes as stale, F6 walks A, B, C, so F6 from B jumps to A instead of wrapping to C. Flow raises write rank and preserve childOrder, so registration order is unnecessary to protect the cycle from automatic raises in this rendering mode.
- evidence: read
- severity: medium
- size: line
- cause: the stale-geometry fallback assumes every raise changes childOrder
- confidence: sure

## Selecting a tab in a flowed pager uses the pointer in the wrong coordinate frame
- where: src/focus/arrangement.ts:438 (pageStateFor)
- scenario: A flowed pager with a 20px top bar wraps a pointer-sensitive stack strategy that marks the second item unplaced when the pointer's body y is below 50 and places both otherwise. At container y=60 the drawn pager passes body y=40 and puts the second tab on page 1. setActiveChild for that tab paginates with y=60, concludes the second tab is already on page 0, and leaves it undisplayed.
- evidence: read
- severity: medium
- size: function
- cause: page selection reduces the viewport to the body but does not translate the pointer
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

<!-- done: 4 findings, files read: 8 -->
