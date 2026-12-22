## Raising a desktop icon writes a window rank that the icon layout ignores
- where: src/store/focus/focus.ts:139 (raisedRank)
- scenario: Put two visible icons in a desktop with a grid inner strategy and call raise on the first. The rank calculation treats the icons as desktop windows in their own peer group and emits a placement change, but desktop passes the icons to grid, which assigns their positions and depths independently of rank. The raise leaves the icon order intact and records a change that has no stacking effect.
- evidence: read
- severity: low
- fix:
- size: function
- cause: window ranking applied to the inner layout's icons
- confidence: sure

## Raising a free pane in floating(desktop) leaves it behind its floating siblings
- where: src/store/focus/focus.ts:205 (raiseIn)
- scenario: Wrap desktop in floatingStrategy, give two visible panes preferred sizes and placement.floating: true, and overlap the first pane with the second. Raising the first finds the inner desktop and takes the rank-writing branch. The outer floating strategy withholds both panes from desktop and assigns their depth from child order, so the second still covers the first after the raise.
- evidence: read
- severity: medium
- fix: src/focus/arrangement.ts
- size: function
- cause: strategy detection ignores the wrapper's item routing
- confidence: sure

## A desktop window on another flowed page causes a spurious rank write
- where: src/store/focus/focus.ts:140 (raisedRank)
- scenario: Put desktop with a one-cell bounded grid for icons inside a flowed pager. Register a sized window, an icon, a second icon, then a second sized window. The second icon starts the next page, so each window is alone in its page's window layer. Raising the first window still compares it with the later window and emits a placement change, although it is already on top on its page.
- evidence: read
- severity: low
- fix: src/focus/arrangement.ts
- size: design
- cause: peer selection ignores flowed page membership
- confidence: likely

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
