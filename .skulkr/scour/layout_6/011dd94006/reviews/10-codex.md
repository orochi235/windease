## A custom moving warp pass can leave declared channel rectangles in flat coordinates
- where: src/layout/warp.ts:11 (warp module contract)
- scenario: Wrap a stack that reports its tab and band rectangles in a typed translation pass. Its apply callback returns the spread input with placements and affordances translated 20 px right, and its invert callback subtracts 20 px. The panes and affordances move, but the tab and band channels still report their old x coordinates. A host following the advertised contract draws those rectangles 20 px to the left of their warped positions.
- evidence: read
- severity: medium
- fix: src/layout/warp/pass.ts, src/layout-types.ts, README.md
- size: design
- cause: projection of channel rectangles is implemented by built-in passes, while the wrapper contract promises it for every pass
- confidence: sure

## Files read

src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 1 findings, files read: 3 -->
