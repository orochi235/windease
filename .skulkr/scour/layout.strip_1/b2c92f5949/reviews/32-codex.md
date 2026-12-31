## An overlapping seam stalls when an earlier fill pane can absorb the first part of a resize
- where: src/layout/strip/drag/dispatch.ts:151 (proposeStrip)
- scenario: In a 300px overlap strip, put a placement.fill pane capped at 150px before two panes with stored widths of 100px. The seam after the middle pane starts at x=200 and advertises leftward travel to x=150. A 20px left drag proposes an 80px middle pane, but the fill pane grows to 120px, leaving the seam at x=200, and the proposal is discarded. A 30px middle width would put the seam under the pointer at x=180 while keeping the last pane at 100px.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: seam inversion holds other widths fixed even when a fill pane must reflow
- confidence: sure

## An end-aligned seam stalls while the following pane is covered by the preceding pane
- where: src/layout/strip/drag/admission.ts:256 (endLeftResize)
- scenario: In a 200px end-aligned scroll strip with gap -50px, use a stored 100px pane followed by a stored 20px pane capped at 80px. The first pane sets the right edge of the row, and the seam starts at x=200. A 20px drag left grows the following pane to 40px, still inside the preceding pane's bounds, so the proposal is discarded. Growing it to 70px puts the seam at x=180. A large drag can reach x=170, so the seam advertises travel even though small drags stall.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: leading slack is treated as one-for-one seam travel when the next pane does not set the occupied edge
- confidence: sure

## Centered static overlaps can move a seam twice as far as requested
- where: src/layout/strip/drag/dispatch.ts:164 (proposeStrip)
- scenario: In a 200px strip with justify: 'center', gap -40px and stored widths 120px, 20px and 50px, the seam after the middle pane starts at x=140. Drag it 4px right. Dispatch grows the middle pane by 8px, assuming the row's leading offset will fall by 4px. The first pane still determines the occupied width, so the row stays centered at the same offset and the seam lands at x=148. Growing by 4px would land at x=144.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: centered growth assumes that every resized pane changes the occupied span
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/admission.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts

<!-- done: 3 findings, files read: 7 -->
