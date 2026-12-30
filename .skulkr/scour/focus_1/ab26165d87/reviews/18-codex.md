## A newly shown pane can disappear from the next reorder announcement
- where: src/focus/announcer.ts:296 (announceReorder)
- scenario: A hosted strip contains focused Editor followed by hidden Notes. The headless renderer supplies undated geometry with isPlaced(Notes) false. Show Notes, then move Editor after Notes before drawing again. The strip places Notes in both reorder projections, but the old placement veto removes Notes from both counts, so the announcer stays silent instead of saying Editor moved to position 2 of 2. The binding already records that Notes became visible and uses that record to discount old geometry for arrivals.
- evidence: read
- severity: medium
- fix: src/focus/announced-order.ts
- size: function
- cause: reorder peers use raw geometry after the binding has tracked what the renderer has yet to draw
- confidence: sure

## A nested desktop loses its raise mode for windows it shades
- where: src/focus/arrangement.ts:92 (iconRanking)
- scenario: Use desktopStrategy(desktopStrategy(stripStrategy)) with minimize: 'icon' on both desktops, raise: 'click' on the inner desktop alone, and maxItems: 1 on the strip. Minimize three windows. The strip takes one icon, and the inner desktop draws the other two as overlapping shades in its own ranked window layer. Clicking the lower shade does not raise it: iconRanking descends past the inner desktop and returns undefined when it reaches the strip, so raiseModeFor never sees the mode of the desktop drawing the shades.
- evidence: read
- severity: low
- fix: src/store/focus/focus.ts
- size: design
- cause: icon ranking assumes every item reaching an iconifying desktop descends to its icon layer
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

<!-- done: 2 findings, files read: 8 -->
