## A locked desktop corner can resize the free edge when the pointer moves along the locked axis
- where: src/layout/warp/swell.ts:279 (INVERT_PANE_EDGE)
- scenario: Put a resizable desktop window under a vertical swell with a stationary pointer field, and set the window's move lock. Desktop still exposes the northeast grip as resize-x because east is free and north is locked. Drag diagonally while the window center is in the swell falloff. The inverse treats the encoded northeast grip as if its north edge can move, uses that hypothetical new depth to calculate the east edge width, and sends the width to desktop. Desktop applies the width and discards the north motion, so the east edge misses the pointer's x. The width should be calculated at the unchanged vertical center.
- evidence: read
- severity: medium
- fix: src/layout/warp/pass.ts
- size: function
- cause: encoded corner treated as two movable edges
- confidence: sure

## A sticky reveal handle can follow a different pane through the warp
- where: src/layout/warp/map-result.ts:187 (mapResult)
- scenario: In a scrolling horizontal strip, hide the middle pane between an ordinary left pane and a sticky right pane. With zero gap, the reveal can be drawn just inside the right pane, where strip assigns it the right pane's sticky inset. Hover over the left pane under a horizontal swell with lift and a reach shorter than the distance between the pane centers. The reveal's REVEAL_ANCHOR still names the left pane, so its cross-axis position and size follow the lifted left pane while the right pane stays put. Scrolling then holds the reveal at the right pane's sticky edge but leaves its hit area displaced vertically. The strip's sticky reveal should deform with the pane it sticks to.
- evidence: read
- severity: medium
- fix: src/layout/strip/handles.ts
- size: function
- cause: reveal drawing anchor differs from sticky owner
- confidence: sure

## A swelled grid divider can leave part of the larger bordering cell without a handle
- where: src/layout/warp/map-result.ts:243 (mapResult)
- scenario: Use a resizable grid with two 100px columns, one 100px row, zero gap, and left then right cells in item order. Apply horizontal swell with gain 2, reach 50px, and the pointer at the right cell's center. Both cells still share the same drawn vertical boundary, but the right cell becomes 200px tall while the left stays 100px tall. The flat cells tie in gridBandOwner, so bandAt takes only the left cell's 100px cross span. The final divider stops halfway down the visible lower half of the right cell's edge, even though that edge controls the same track. The divider's hit area should cover the shared track boundary across the drawn spans of both neighbors.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: divider extent follows one of two equally adjacent cells
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
