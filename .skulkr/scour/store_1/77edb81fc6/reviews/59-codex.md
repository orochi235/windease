## Desktop raise writes a rank that the icon layout can ignore
- where: src/store/focus/focus.ts:151 (raisedRank)
- scenario: Put two explicitly marked icons in desktopStrategy(stripStrategy) and call raise on the first icon. The store ranks it above the second by writing placement.rank, but desktop uses the inner strategy's icon depths and strip does not use rank. The call emits a placement change without raising the icon.
- evidence: read
- severity: low
- size: design
- cause: window paint ranking applied to the inner icon layout
- confidence: sure

## An icon-minimized window that fell back to shading is ranked in the icon layer
- where: src/store/focus/focus.ts:139 (raisedRank)
- scenario: Configure desktopStrategy with minimize:'icon' and an inner grid with capacity for one icon. Fill the slot with an explicit icon, then minimize a second window. Desktop shades the minimized window in the regular window layer because the grid leaves it unplaced. Calling raise on the shaded window only compares its rank against icons. If an overlapping regular window already has a greater rank than the icons and the resulting new rank, it stays in front. Raise should use the layer the minimized pane actually occupies.
- evidence: read
- severity: medium
- size: design
- cause: requested icon status substituted for resolved desktop layer
- confidence: sure

## An outer floating pane can absorb a desktop raise
- where: src/store/focus/focus.ts:146 (raisedRank)
- scenario: Use floatingStrategy(desktopStrategy()) with two sized panes marked floating and call raise on the first. The outer strategy paints these panes in child order above the tiled layout. The store finds the inner desktop and raises by writing rank, leaving the first floating pane behind the second. With only one tiled window, an outer floating pane can also cause the store to write a higher rank to that window even though it already tops the desktop layer.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: design
- cause: desktop detection discards outer wrapper item routing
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
