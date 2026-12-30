## A pass channel can overwrite a transformed rectangle coordinate
- where: src/layout/warp/map-result.ts:278 (mapResult)
- scenario: A custom strategy declares a badge rectangle with channels `badgeX`, `badgeY`, `badgeW`, and `scale` for its height. These are four distinct keys, as required by the channel rectangle API. Wrap the strategy in tilt and draw a pane at half scale. The badge height is mapped geometrically and then replaced with the pane's scalar `scale` of 0.5. The result advertises that scalar as the badge's height instead of returning the transformed badge rectangle.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pass scalars and declared rectangle coordinates share an unchecked key space
- confidence: sure

## A split grid divider slips behind the pointer when swell changes the drawn gap
- where: src/layout/warp/swell.ts:318 (invertAffordance)
- scenario: Warp a resizable grid with tilt followed by horizontal swell. Use a 400×100 viewport, one 100px row at the near edge, pixel columns 50px and 100px, a 40px gap, and keep the swell pointer at x=0 with gain 3 and reach 100. Tilt splits the divider into bands and leaves this row's pane geometry unchanged. The first divider is drawn at x=175, and a first-column width of 80px would draw it at x=220. A center-grab dragged to x=220 instead requests about 76px and redraws the divider around x=215. The inverse subtracts the old 50px drawn half-gap even though the half-gap at the requested width would be 44px.
- evidence: read
- severity: medium
- fix: src/layout/warp/compose.ts
- size: function
- cause: inverse keeps the drawn half-gap fixed while the pane's scale changes
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 2 findings, files read: 5 -->
