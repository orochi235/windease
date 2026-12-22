## End-aligned seams disappear when a preceding track overlaps the trailing track
- where: src/layout/grid/seams.ts:102 (seamAt)
- scenario: In a resizable 120px-wide grid with two occupied pixel columns [100, 20], gap -50 and justify 'end', the second column ends 30px before the first. The seam switches to resizing the second column but caps it at 40px (20px plus the 20px of slack). Both projected endpoints leave the seam stationary, so the handle disappears. Growing the second column to 70px fits the viewport and would move the seam 20px left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: end-aligned resize budget omits overlap before the occupied edge
- confidence: sure

## Sticky tracks can freeze partly outside the viewport with overlapping tracks
- where: src/layout/grid/sticky.ts:21 (stickyInsets)
- scenario: Set tracks.cols to [30, 100, 200], gap to -60 and overflowMode to 'scroll', with a 120px viewport and the first two columns sticky on x. Starts are 0 and -30; after scrolling both tracks into their stuck positions, the second remains 30px outside the visible leading edge. Its sticky seam inherits the same displacement. The frozen group should hold at the leading edge with the configured overlap intact.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sticky group origin uses the first track start instead of the occupied union
- confidence: sure

## A zero-delta resize rounds a fractional pixel track and changes the layout
- where: src/layout/grid/seams.ts:336 (draggedTracks)
- scenario: Dispatch a delta-only drag event with dx: 0, as the seam tests do, for the first seam of a resizable 300px-wide grid with two occupied columns sized [100.5, 100]. The current width is strictly between the bounds, so the delta path rounds it to 101 and dispatchGrid writes that width to config. A zero move should preserve the configured 100.5px.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounding precedes the zero-movement check
- confidence: sure

## Files read

src/layout/grid/room.ts
src/layout/grid/seams.ts
src/layout/grid/sticky.ts
src/layout/grid/strategy.ts
src/layout/grid/tiling.ts
src/layout/grid/tracks.ts

<!-- done: 3 findings, files read: 6 -->
