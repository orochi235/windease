## Pointer tracking accepts points clipped by the observed element itself
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: Observe a 200px-wide container with its own `clip-path: inset(0 50% 0 0)`. At x=150 relative to the container, the border-box check succeeds and the shape checks only visit ancestors. The pointer is reported inside even though the container's right half is clipped away.
- evidence: read
- severity: medium
- fix: src/clip-box.ts
- size: function
- cause: shape clipping starts at the parent
- confidence: sure

## A degenerate rectangular clip gains a positive area when rotated
- where: src/clip-path.ts:117 (clipPathBounds)
- scenario: Rotate an ancestor with `clip-path: inset(0 50% 0 50%)` by 45 degrees in a workspace. Its clip has zero area, but transforming the remaining vertical line gives an axis-aligned rectangle with positive width and height. Seam measurement can draw a segment inside that rectangle even though the clip leaves no area visible.
- evidence: read
- severity: low
- fix: src/clip-path.ts, src/react/workspace-measure.ts
- size: function
- cause: transforming an empty clip as a drawable rectangle
- confidence: sure

## Pointer tracking applies clips that a modal dialog escapes
- where: src/clip-box.ts:193 (pointInVisibleBox)
- scenario: Mount an observed container in a native modal dialog descended from a div with `clip-path: inset(0 50% 0 0)`. After `showModal()`, move over the dialog outside that div's clip. The browser draws the dialog in the top layer, but pointer tracking rejects the point because it tests the div's shape even when `holdingAncestors` marks it `aboveTopLayer`.
- evidence: read
- severity: medium
- fix: src/clip-box.ts
- size: line
- cause: ignoring top-layer escape before testing shape clips
- confidence: sure

## Relative translations using CSS round() resolve to zero
- where: src/css-length.ts:48 (cssLength)
- scenario: Give a 300px-wide container `translate: round(nearest, 50%, 100px) 0`. The browser resolves the relative translation to 200px. The frame code parses that mixed percentage and length expression through this reader, which has no round() branch, and substitutes 0. Layout-coordinate conversions then use the wrong translation.
- evidence: read
- severity: low
- fix: src/css-length.ts, src/react/css-length.ts
- size: function
- cause: divergent computed CSS math readers
- confidence: likely

## Collapse projection omits the visible viewport from departure hooks
- where: src/collapse.ts:344 (projectedDepartureState)
- scenario: Use a scrolled floating container with a floating pane anchored to a sticky tile, then move the tile out. Commit passes the visible layout viewport to the floating strategy so the pane detaches from the displayed sticky position. The collapse projection constructs a DepartureLayout without that viewport, so the same strategy can detach from the tile's unstuck position and give a policy inspecting projected state a different answer.
- evidence: read
- severity: medium
- fix: src/collapse.ts, src/focus/strategy-visibility.ts, src/container-host/strategy-calls.ts
- size: design
- cause: projection reconstructs a partial departure context
- confidence: sure

## An invisible container still receives pointer coordinates
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: Apply `visibility: hidden` to a pointer-observed container while keeping it laid out. Its client rect still contains the cursor, and the helper never tests its computed visibility, so the host keeps feeding the pointer to its strategy even though the container's box is invisible. Workspace measurement treats the same computed visibility as an empty clip.
- evidence: read
- severity: medium
- fix: src/clip-box.ts
- size: line
- cause: border-box hit ignores computed visibility
- confidence: sure

## Files read
src/child-slot-projection.ts
src/child-sort.ts
src/clip-box.ts
src/clip-path.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/css-length.ts

<!-- done: 6 findings, files read: 9 -->
