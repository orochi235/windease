## Tilt stops scaling a stacked tab band when it consumes the body
- where: src/layout/warp/map-result.ts:72 (rectInFrame)
- scenario: Wrap a bottom-sided stacked-tab stack in tilt 1 and shrink its viewport until the tab band uses the full 150 px height. The active body is still placed, with height 0 at y=0. Tilt projects that body to y=18.75 and halves its width, but the attached tab band and its tabs keep their full height because frameScale(0, 0) returns 1. The band extends below the 150 px viewport, and its height jumps as the body goes from 1 px to 0 px. It should retain the pane's perspective scale at that boundary.
- evidence: read
- severity: medium
- fix: src/layout/warp/map-result.ts, src/layout/warp/tilt.ts
- size: function
- cause: frame scale inferred from a zero extent
- confidence: sure

## A headless desktop drag without grabRatio can move opposite the pointer under swell
- where: src/layout/warp/swell.ts:240 (INVERT_TRANSLATION)
- scenario: Use warp(desktopStrategy(), [swell({ gain: 2, reach: 100 })]) with a fixed layout pointer at x=0 and a draggable 100 px wide window at x=0. The drawn title center is x=75. A headless host sends a drag from x=75 to x=85 with dx=10 and omits the optional grabRatio. The fallback samples the old pane with the swell centered at x=75, so it estimates the grab ratio as about 0.72 instead of 0.5. The new inverse then solves for that wrong ratio under the field centered at x=0 and moves the window left. The inferred grab should use the field that drew the supplied starting frame.
- evidence: read
- severity: medium
- size: function
- cause: previous grip position substituted for the layout pointer
- confidence: sure

## A warped reveal handle can use a different pane's frame from the sticky pane that carries it
- where: src/layout/warp/map-result.ts:187 (mapResult)
- scenario: In a zero-gap vertical scroll strip with neighbor resizing and overshoot set to hide, place a hidden pane between a regular pane A and a sticky pane C. The reveal handle sits just inside C, so the strip assigns its sticky inset relative to C, while REVEAL_ANCHOR still names A. With tilt, A and C have different scales. Warp projects the handle using A and falls back to the sticky track for its inset. The stuck handle's width, height, and offset then differ from the result of projecting it with the pane it sits on. For 100 px panes in a 400 px viewport at tilt 1, the button uses A's 4/7 scale while the frozen surface uses C's 2/3 scale. The handle should stay in the same relative slot as C when C sticks.
- evidence: read
- severity: low
- fix: src/layout/warp/map-result.ts, src/layout/strip/handles.ts
- size: function
- cause: reveal projection anchor and sticky owner differ
- confidence: sure

## Files read

src/layout/warp/map-result.ts
src/layout/warp/options.ts
src/layout/warp/pass.ts
src/layout/warp/swell.ts
src/layout/warp/tilt.ts

<!-- done: 3 findings, files read: 5 -->
