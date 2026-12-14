## Placed descendants can keep stale coordinates when a nested scroller moves their container
- where: src/react/focus/usePublishGeometry.ts:121 (usePublishGeometry)
- scenario: Mount a placed Zone inside a host-owned overflow div within another Zone, with no `scrollRef` on either Zone. Scroll the inner div. The outer Zone's border box stays still, and the inner Zone has no scroll observer because it is a member. No store update is needed to scroll, so the inner Zone's published child rectangles can stay at their previous document positions. Keyboard navigation refreshes flow geometry only and can score these children at the stale positions.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: viewport invalidation is limited to root border-box changes
- confidence: likely

## Content-sized preset widths stay stale when horizontal chrome changes
- where: src/react/measure.tsx:29 (MeasuredContent)
- scenario: In a horizontal strip, render a Panel with `hints={{ sizing: { w: 'content' } }}` and a single fixed-width child. Change only the Panel's horizontal padding from 0 to 20px on each side. The max-content measurement div keeps its dimensions, so its ResizeObserver does not fire and the strip keeps allocating the old width. The natural width should grow by 40px to include the padding.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: chrome extents are sampled only on content-box resize
- confidence: sure

## Geometry rounding can change which pane an arrow key selects
- where: src/react/focus/usePublishGeometry.ts:219 (usePublishGeometry)
- scenario: Two rightward candidates lie 100px from the focused pane and are vertically aligned with it. The first candidate in store order moves 0.4px farther right when a fractional layout recalculates, while the second stays put. The publisher retains the first candidate's old rect because the movement is within its 0.5px tolerance. ArrowRight still picks the first candidate on the stale tie even though the second is now closer. The minimum navigable size does not apply to the resolver's distance comparisons.
- evidence: read
- severity: low
- fix:
- size: line
- cause: coordinate tolerance applied before exact distance comparisons
- confidence: sure

## Responsive border changes can leave root child coordinates stale
- where: src/react/focus/usePublishGeometry.ts:102 (measureRoot)
- scenario: Give a fixed-size root Zone a 16px right border at one viewport breakpoint and a 16px left border at another. Keep the Zone's page position and dimensions fixed. Resizing the window across the breakpoint moves every absolute child 16px right, but the resize listener sees the same root border box and returns before invalidating the child projection. With no React update, the published child coordinates stay at the old border inset.
- evidence: read
- severity: low
- fix:
- size: function
- cause: child projection invalidation depends on border-box changes
- confidence: sure

<!-- src/react/presets.tsx is absent from the frozen commit and working tree. -->

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 4 findings, files read: 4 -->
