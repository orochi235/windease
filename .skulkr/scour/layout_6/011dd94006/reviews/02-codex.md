## Zoom can place a pane beyond the viewport without reporting overflow
- where: src/layout/zoom.ts:40 (zoomLayout)
- scenario: A zoomed strip with 16 px padding is resized to 12 px wide while remaining 200 px high. The pane is placed at x=16 with width 0 and height 168, so its right edge is 4 px past the viewport, but the result has no overflow. The zoom placement should stay within the available bounds even when padding consumes the entire axis.
- evidence: read
- severity: low
- fix: src/layout/zoom.ts
- size: line
- cause: extent clamps without clamping the inset origin
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 1 findings, files read: 3 -->
