## Ancestor scrolling leaves flow child geometry at its old position
- where: src/react/focus/usePublishGeometry.ts:89 (usePublishGeometry)
- scenario: Put a strategy-free root Zone with focusable children inside an ordinary overflow:auto wrapper and scroll the wrapper. The captured event comes from an ancestor of the root, so the frame republishes only the root. The flow measurement listens for scroll inside the root and does not subscribe to its origin when it is a root. A consumer of useGeometrySource therefore reads child positions from before the scroll until some other measurement runs, even though the root position has already changed.
- evidence: read
- severity: medium
- size: function
- cause: ancestor scroll refreshes only the root publisher
- confidence: sure

## Positioned child geometry omits the left-side scrollbar inset
- where: src/react/focus/usePublishGeometry.ts:215 (usePublishGeometry)
- scenario: Give a placed Container a fixed viewport and style it with direction: rtl and overflowY: scroll. In browsers with a classic scrollbar on the left, the positioned children's coordinate origin is inset by the scrollbar as well as the border. Publication starts at the measured border box and adds only borderLeftWidth, so the reported focus rectangles are shifted left by the scrollbar width relative to the visible panes.
- evidence: read
- severity: medium
- size: function
- cause: border widths used in place of the DOM client inset
- confidence: sure

## A duplicate renderer can change placement eligibility without notifying subscribers
- where: src/react/focus/usePublishGeometry.ts:177 (usePublishGeometry)
- scenario: Mount two Containers for the same store container with different widths, using a capped grid that withholds different numbers of panes at those widths. After one renderer writes its unplaced list, rerender the other with unchanged layout and geometry. It overwrites the live list with its previously written list, so useGeometrySource().isPlaced reports different eligibility while registry subscribers receive no notification.
- evidence: read
- severity: low
- size: line
- cause: change detection compares against the renderer's last write instead of the live entry
- confidence: sure

<!-- src/react/presets.tsx is absent from the frozen commit. Commit 4bf2f1c9 split it into src/react/presets/ modules, outside the listed review scope. -->

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 3 findings, files read: 4 -->
