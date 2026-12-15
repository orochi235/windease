## Two renderers can publish contradictory placement status for the same child
- where: src/react/focus/usePublishGeometry.ts:203 (usePublishGeometry)
- scenario: Render the same root in two Containers in one GeometryProvider, with a narrow fixed viewport that withholds a grid child and a wide one mounted last that places all the children. Re-render just the stationary narrow Container. It replaces the unplaced list before checking root ownership. The child retains its wide-renderer rect but isPlaced returns false, so keyboard navigation skips the pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unplaced entries bypass geometry ownership
- confidence: sure

## Scrolling a placement shell leaves its child geometry at the old position
- where: src/react/focus/usePublishGeometry.ts:262 (usePublishGeometry)
- scenario: Give a 100px fixed-viewport Container the style { maxHeight: 100, overflow: 'auto' } and a vertical strip with overflowMode:'scroll' whose children are taller than 100px. Scroll the box. The capture listener refreshes geometry, but layout.scroll stays zero without scrollRef and scrolledSlots stops before visiting the shell. The DOM panes move while the registry reports their old positions, giving incorrect directional navigation across this and another container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection omits the shell's own scroll offset
- confidence: sure

## A paragraph can alternate indefinitely between placed and withheld
- where: src/react/measure.tsx:39 (MeasuredContent)
- scenario: In a narrow vertical Container strip with overflowMode:'unplaced', leave 30px below the first pane for a second pane with hints.sizing.h:'content'. Give the second pane a paragraph that is one 18px line when unwrapped and three lines at the strip width. The same height probe takes 100% of its containing box in both states. Withheld, Container gives it an offscreen auto-width box that shrink-wraps the long line, so the strip admits it at 18px. Placed, it wraps to 54px, so the strip withholds it again. The observer can keep alternating the two results instead of settling on a withheld pane.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: offscreen probes lose the intended wrapping width
- confidence: sure

## A grid-styled Panel measures its allotted height as its content height
- where: src/react/measure.tsx:39 (MeasuredContent)
- scenario: In a vertical strip with defaultItemSize:100, use a Panel with hints.sizing.h:'content', style={{ display:'grid' }}, and one intrinsically 24px-tall child. The measurement wrapper is a grid item with auto height and stretches to the grid area by default. Its observer feeds the already allotted pane height back to the strip, keeping the pane near 100px instead of reducing it to the 24px content plus chrome.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: line
- cause: natural-height probe inherits grid item stretch
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

The frozen commit has no `src/react/presets.tsx`. Its replacement modules were consulted only for call context.

<!-- done: 4 findings, files read: 4 -->
