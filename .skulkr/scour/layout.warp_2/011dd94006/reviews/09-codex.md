## Active warp eagerly measures every strip divider’s resize bounds
- where: src/layout/warp/map-result.ts:63 (mapBuryTravel), src/layout/warp/map-result.ts:241 (mapResult)
- scenario: Lay out a long resizable strip under swell and move the pointer over it, even with a headless renderer that only consumes placements. Ordinary non-bury seams use lazy bounds, but mapBuryTravel reads bounds before checking bury, and carryFields also spreads the affordance. Each seam therefore probes strip resize limits across the row on every active layout, making the divider work at least quadratic in the number of panes. Unused bounds should stay lazy through the transform.
- evidence: read
- severity: medium
- fix: src/layout/frame-fields.ts, src/layout/warp/compose.ts
- size: function
- cause: eager reads of lazy seam bounds
- confidence: sure

## Tilted column-divider bands extend into neighboring rows with overlapping grid tracks
- where: src/layout/warp/map-result.ts:208 (mapResult / bandAt)
- scenario: Tilt a resizable two-by-two grid with 100px tracks, a -20px gap, a 400px viewport height, tilt 1, and horizon 0.1. The first row's column-divider band takes its x from the first row's pane, but seamSpan also includes the portion of the second row's pane intersecting its flat y range. The first pane's drawn bottom is about 74.29px, and the second pane carries flat y=100 to about 78.71px. The first row's handle thus extends over 4px past its own divider while holding the first row's x. Each split handle should follow its own row's divider through the overlap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: split band span includes neighbors from other rows
- confidence: sure

## Tilt inverts row-divider motion at a different depth from the one used to draw it
- where: src/layout/warp/tilt.ts:269 (tilt / invertAffordance)
- scenario: In a 200px-high scrolling tracked grid with a 25px first row, no gap, tilt 4 and horizon 0.75, drag the first row divider from its center to the position a 185px row would draw it. The 4px divider is drawn at the scale of its bottom edge, 2px below its center. The inverse instead projects the center itself and adds a constant correction measured at the old depth. The correction changes as the seam moves, so the requested flat center is about 185.94px and the pixel track rounds to 186px instead of 185px.
- evidence: read
- severity: low
- fix:
- size: function
- cause: divider-center inverse uses the wrong depth anchor
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
