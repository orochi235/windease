## A resize handle cannot shrink a window past the near side of the viewport
- where: src/layout/desktop/resize.ts:77 (edgeRange)
- scenario: In an unclamped desktop, drag a 100px-wide window to x=-80, then shrink it by 40px from the east. Its east edge stops at x=0 and the window stays 80px wide, even though a 60px window would respect the size limits and keep the west edge anchored. The reverse case occurs on the far side, where the west handle cannot shrink a window past the viewport's right edge. The same bounds affect keyboard resizing.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: viewport bounds constrain shrinking as well as growth
- confidence: sure

## A full icon grid refuses reordering a window that the desktop still draws as a shade
- where: src/layout/desktop/strategy.ts:233 (desktopStrategy)
- scenario: Use desktopStrategy(gridStrategy) with minimize:'icon' and inner:{maxItems:1}. With one authored icon, one minimized window drawn as a fallback shade, and two open windows, reorder the shade among the open windows while keeping the authored icon first. Desktop layout treats this as a window reorder and reports a valid preview, but canAccept sends the shade to grid admission, where its missing icon cell rejects the reorder.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts
- size: function
- cause: admission uses requested icon status instead of the drawn fallback layer
- confidence: sure

## The documented headless title drag jumps on the move after unzooming
- where: src/layout/desktop/dispatch.ts:183 (gripDelta)
- scenario: Follow README.md's headless title-drag instructions and send point and the press's center-relative grabOffset. Press at x=100 in a 400px-wide zoomed window, then move to x=110. The restored 100px-wide window puts its left edge at x=85, preserving the quarter-width grip. Moving to x=111 then puts the left edge at x=161 because the old -100px center offset is applied to the narrower title. The documented sequence needs grabRatio.x to keep the original grip across both moves.
- evidence: read
- severity: medium
- fix: README.md
- size: line
- cause: the documented payload omits the horizontal grab fraction
- confidence: sure

## Iconifying a window removes its node kind from the inner strategy's input
- where: src/layout/desktop/place.ts:56 (projectIcon)
- scenario: Wrap a custom icon strategy that groups visible icons by LayoutItem.kind. A store pane with kind:'mail' and placement.icon:true reaches it with the kind intact. A minimized mail pane under minimize:'icon' reaches the same strategy with kind undefined and falls into its unclassified group. The node kind should survive the icon size projection.
- evidence: read
- severity: low
- fix: src/layout/desktop/place.ts
- size: line
- cause: icon projection copies selected fields and omits kind
- confidence: sure

## Direct desktop arrival previews ignore the supplied pin-preserving order
- where: src/layout/desktop/layout.ts:59 (desktopGeometry)
- scenario: Call desktop layout directly with three implicitly positioned windows in order [a, pinned, b] and preview a new first window using insertItem, insertIndex:0 and insertOrder:[new, pinned, a, b]. The desktop splices the new window before a and draws the pinned window in cascade slot 2. The supplied settled order keeps it in slot 1, where the committed order draws it.
- evidence: read
- severity: low
- fix: src/layout/desktop/layout.ts
- size: function
- cause: the fallback arrival splice uses the index and ignores the settled order
- confidence: sure

## Files read

src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize-edge.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 5 findings, files read: 9 -->
