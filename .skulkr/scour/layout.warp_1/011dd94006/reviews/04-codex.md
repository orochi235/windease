## Floating into an active swell misses the requested corner
- where: src/layout/warp/compose.ts:487 (warp, float.place)
- scenario: Float a 100×100 tab at (100, 100) into an unclamped desktop wrapped in swell with reach 100 and lift 40 while the destination host's pointer is at (100, 100). The inverse receives no pointer, so it stores the flat corner unchanged. Layout sees the pointer, computes focus 0.5 at the pane center, and draws the top at y=80 instead of y=100.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear/float.ts
- size: function
- cause: float placement drops the destination layout pointer
- confidence: sure

## A pass that restates the same overflow has its added reach counted again
- where: src/layout/warp/compose.ts:106 (reportsOverflow)
- scenario: A base layout reports 40px of right overflow. A custom pass moves the rightmost pane 20px farther out and deliberately returns a fresh overflow object with w=40 and h=0, keeping the scroll extent fixed. The equality check treats the pass as if it carried the old object through, so the final result reports 60px instead of the pass's stated 40px.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: numeric equality conflates restated and carried overflow
- confidence: sure

## A zoomed window is positioned using the size it will lose on transfer
- where: src/layout/warp/compose.ts:494 (warp, float.place)
- scenario: Float a zoomed desktop window into another unclamped desktop wrapped in tilt, passing the source desktop as `from` and no size override. Warp inverts the requested corner using the incoming window's zoomed placement.size. The same float operation then discards that zoom and restores the original size. Tilt projects the corner using the restored height, so the transferred window misses the requested drop point.
- evidence: read
- severity: medium
- fix: src/tear/float.ts
- size: function
- cause: inverse sizes the incoming pane before source zoom cleanup
- confidence: sure

## A paged floating pane loses its grip when it detaches from a tilted snap target
- where: src/layout/warp/compose.ts:634 (warp, forwarded event)
- scenario: Use warp(pageStrategy(floatingStrategy(gridStrategy)), [tilt({ tilt: 1 })]) with `inner: { snap: 'fill' }`. Fill a tile with a smaller floating pane, then drag it clear of the tile. The pager forwards the nested snap option to floating, but Warp tests the outer options.snap and skips the inverse for the detached pane's size and grab ratio. Floating computes the new corner from a global inverse of the pointer, so the pane jumps away from the grip as it becomes free.
- evidence: read
- severity: medium
- fix: src/layout/floating.ts, src/layout/page/strategy.ts
- size: design
- cause: fill detection reads the wrapper's option bag
- confidence: sure

## Overlapping tilted rows pick the earlier row in empty columns
- where: src/layout/warp/compose.ts:540 (gridRowPoint)
- scenario: In a 400px-high grid with 50px rows and tilt 1, the first two projected rows overlap from y≈71.4 to y≈73.3. With a resident in column 0 of each row, a pointer at (210, 72) in an empty column resolves to row 0 because the scan returns the first row containing y. The grid's track lookup gives later tracks precedence at overlaps, and the same overlap over the two resident panes resolves to the later pane when the residents are in row order.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: early return from a front-to-back row scan
- confidence: sure

## Bow can throw when laying out a large collection
- where: src/layout/warp/bow.ts:40 (bow.apply)
- scenario: Run a nonzero bow over a large generated collection, such as 150,000 records laid out by a scrolling packer. Bow spreads all pane centers into Math.min and Math.max, exceeding the call argument limit on V8 and throwing RangeError instead of adding angle channels.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: variadic extrema over an unbounded collection
- confidence: sure

## A resize overshoots when it crosses an independently held swell pointer
- where: src/layout/warp/invert.ts:225 (invertEvent)
- scenario: A host keeps the layout pointer fixed at (100, 40) while independently dragging a horizontal resize handle from (80, 40) to (100, 40). With swell gain 2 and reach 100, both endpoints belong to the same field, and the base should receive about 10.26px of travel. At the coincident sample, Warp assumes the layout pointer moved with the grip, reconstructs an old field centered at x=80, and sends 20px.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/container-host/strategy-calls.ts
- size: design
- cause: equal coordinates are mistaken for shared pointer history
- confidence: sure

## Files read

src/layout/warp/bow.ts
src/layout/warp/compose.ts
src/layout/warp/invert.ts

<!-- done: 7 findings, files read: 3 -->
