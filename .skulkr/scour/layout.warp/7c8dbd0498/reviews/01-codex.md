## Stepping can resize a pane held by the collapse policy
- where: src/layout/strip.ts:270 (stepped)
- scenario: A collapse policy reserves 25px for an empty group in a row with step 10. snapAxis leaves that group at 25 because its floor and cap coincide, but when all panes have pixel sizes and the collapsed group is last, stepped assigns the other panes' rounding drift to the group. For example, a 24px fixed pane rounds to 20 and the group renders at 29 instead of the policy's 25.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: remainder recipient ignores collapse constraints
- confidence: sure

## A turned pane can draw across its siblings when its slot shrinks
- where: src/layout/strip.ts:537 (placedRect)
- scenario: A pane with preferredSize 100×50 and turn 90 is followed by an ordinary 50px pane in a 60px horizontal strip. Squeeze can reserve 30px for each pane, but the first still draws its 50px-wide rotated box centered in that 30px slot. It overlaps the sibling and extends beyond the strip despite both placement rectangles fitting.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: turn draw size ignores resolved slot
- confidence: sure

## Tilt and swell erase the placement's turn and collapse metadata
- where: src/layout/warp.ts:255 (tilt), src/layout/warp.ts:382 (swell)
- scenario: Wrap a strip containing a turned panel or a group held closed by a collapse policy in tilt with nonzero strength or in an active swell. Each pass constructs a fresh rect with only x, y, z, w and h. The resulting placement loses the turn needed to draw the panel and the collapsed flag that identifies the closed group.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: deformation reconstructs placement rectangles from geometry alone
- confidence: sure

## Dragging beside unlocked panes can partially resize a row and then throw on a locked pane
- where: src/layout/strip.ts:1349 (dispatchAffordance), src/layout/strip.ts:671 (storeWrites)
- scenario: In a 400px neighbor strip, three panes each prefer 100px and only the third has lock.resize. The first seam advertises only the first two panes in affects. A 10px drag plans 110/90, and pinRest adds a 100px write to the third because it would otherwise fill 200px after the first explicit writes. The store applies the first two writes and throws on the third, leaving the locked pane rendered at 200px. ContainerHost checks only affects, and a surrounding transaction cannot roll back the first two writes.
- evidence: read
- severity: high
- fix: —
- size: function
- cause: collateral writes bypass resize-lock preflight
- confidence: sure

## Warp supplies desktop drags with a screen-space origin and a layout-space delta
- where: src/layout/warp.ts:636 (warp)
- scenario: Drag a window in warp(desktopStrategy(), [tilt({ tilt: 1 })]) with desktop drag enabled. The desktop handler starts from affordance.rect and adds the delta. Warp inverts the event but forwards the projected affordance rect, so even a tiny drag from a title bar whose projected x differs from its base x jumps the window toward the projected coordinates before applying tilt again.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: dispatch forwards the transformed handle geometry to the base strategy
- confidence: sure

## Strip config checking flags crossAlign as an unknown key
- where: src/layout/strip.ts:1092 (stripStrategy.configSpec)
- scenario: Set crossAlign to 'center' for a panel with an aspect hint. Layout reads and applies the documented setting, but checkStrategyConfig reports it as unknown because the strip spec omits it.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: supported option missing from config spec
- confidence: sure

## Overlap mode replaces a small positive gap with a negative gap
- where: src/layout/strip.ts:938 (overlapSpacing)
- scenario: Put two fixed 100px panes with gap 20 in a 210px overlap strip. The row needs to remove 10px from its one gap, so it can keep a 10px gap and use all 210px without overlapping. The computed spacing is -10 because usableMain already excludes the full 20px gap, so the panes overlap and leave 20px empty.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: spacing calculation treats a reduction from the configured gap as the replacement gap
- confidence: sure

## Overlap overflow can omit the protruding right edge of a wide pane
- where: src/layout/strip.ts:1283 (layout)
- scenario: In a 150px overlap strip with zero gap, put a 200px pane before a 50px pane. The selected spacing is -100, so the last pane ends at 150 and the first ends at 200. Layout reports no overflow although the first pane extends 50px past the viewport.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: overflow uses the last pane's end instead of the furthest placed edge
- confidence: sure

## A seam drag discards a scalar share on the perpendicular axis
- where: src/layout/strip.ts:222 (withShare)
- scenario: Two siblings have scalar shares 0.25 and 0.75, and a third pane has only an explicit height. Resize the two shared panes in a horizontal strip, then change the strip axis to vertical. The resized panes now have only w shares, so they split the space left by the height-sized pane equally instead of retaining their original 25/75 vertical shares. The scalar was valid on both axes before the horizontal drag.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: axis-specific write drops the scalar's other-axis value
- confidence: sure

## Warp leaves a drop preview's cursor in the outer coordinate space
- where: src/layout/warp.ts:608 (warp compose)
- scenario: Wrap a cursor-driven strategy in tilt and request a drop preview. The base strategy receives preview.cursor unchanged even though it lays out in table space. A preview that places the dragged pane at preview.cursor produces a pane projected again away from the requested drop point. Normal pointer input takes the inverse path.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: composition transforms pointer but forwards the preview cursor unchanged
- confidence: sure

## A stepped strip can shrink its last pane below its minimum and create overflow
- where: src/layout/strip.ts:278 (stepped)
- scenario: Six fill panes with 15px minimums fit at 16px each in a 96px row. With step 10 they each snap to 20, and the -24px remainder is charged to the last pane alone. Its result clamps to 0, leaving the first five consuming 100px. The last pane disappears below its floor and the previously fitting row overflows.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: remainder assignment ignores recipient capacity
- confidence: sure

## A small shrink jumps an oversized scrolling pane straight to the viewport width
- where: src/layout/strip.ts:1394 (dispatchAffordance)
- scenario: A 300px horizontal scroll strip has fixed 400px and 100px panes with the default redistribute mode. The first pane's seam is rendered with valueNow 400 but advertises valueMax 300. Drag left by 1px while the seam is visible after scrolling. The requested 399px clamps to 300, shrinking the pane by 100px.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: resize ceiling assumes extents cannot exceed the viewport
- confidence: sure

## Tilt can turn ordinary vertical scroll overflow into a hundreds-of-millions-pixel placement
- where: src/layout/warp.ts:189 (scaleAt)
- scenario: Apply tilt 1 to a vertical scroll strip 300px high with three 250px panes. The third pane ends at y=750, beyond the projection pole at y=600. scaleAt clamps the negative denominator to 0.000001, so that pane becomes 250 million px tall and warp reports an enormous scrolling extent. The bounded projection also no longer has the inverse used by gestures.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: perspective singularity lies inside supported scrolling coordinates
- confidence: sure

## Tearing a tab into a warped desktop places it away from the drop point
- where: src/layout/warp.ts:634 (warp)
- scenario: Tear a tab from a stack inside a tilted desktop. DragEngine gives the composed float hook the cursor relative to the displayed desktop. Warp forwards float unchanged, so desktop writes the cursor x and y as base coordinates and tilt projects that placement again. The torn window opens away from the cursor.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/tear.ts, src/dnd/DragEngine.ts
- size: design
- cause: float placement forwarding lacks inverse mapping and viewport context
- confidence: sure

## Swell's resized pane edges and mapped seam can diverge
- where: src/layout/warp.ts:376 (swell)
- scenario: A horizontal strip has two adjacent 100px panes, cursor x=0, reach 200 and gain 2. The first pane's center maps from 50 to 93.75 and its width becomes 175, giving a trailing edge of 181.25. The seam center maps from 100 to 175. The handle sits 6.25px inside the pane rather than over its edge, with larger differences for larger panes or gains.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: rects use local center scale while seam positions use the nonlinear point map
- confidence: sure

## A single horizontal nudge can lose the induced vertical part of a warped drag
- where: src/layout/warp.ts:512 (invertEvent)
- scenario: Use swell({ lift: 28, reach: 120 }) with a free two-axis drag. A headless caller sends a pointer move with point and dx only, which LayoutEvent permits. For an endpoint at the cursor, the inverse adds 28px of cross displacement, while the earlier point one dx away gets less. The base strategy receives the transformed dx but no dy, dropping the cross-axis movement necessary to follow the pointer.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: transformed delta components are gated by which outer components were supplied
- confidence: sure

## Warped sticky seams drift away from their panes when scrolled
- where: src/layout/warp.ts:138 (mapResult)
- scenario: Tilt a horizontal scrolling strip whose first two 100px panes are sticky. At tilt 1, put the panes inside enough vertical padding that they project narrower than 100px. The pane rectangles and handles shrink, but the sticky insets still stack the second pane at the first pane's original width, and the first handle still uses the original trailing edge. Once scrolled far enough to stick, the first handle floats past its pane and the two sticky panes develop a gap.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: deformation maps rects and leaves sticky inset geometry in base space
- confidence: sure

## Unplaced mode's default oversize clamp can still overflow on the first pane

- where: src/layout/strip.ts:1065 (placedOf), src/layout/strip.ts:435 (resolveRow)
- scenario: In a 300px strip with overflowMode 'unplaced', the first pane has a preferred width and a minimum width of 400px. The first pane is accepted by design. The default oversize 'clamp' promises to hold it inside the container, but sizing still gives it 400px because its floor wins. The outcome matches opt-in oversize 'overflow'.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: oversize clamp leaves the oversized first pane's floor binding
- confidence: sure

## Files read

src/layout/strip.ts
src/layout/turn.ts
src/layout/warp.ts
src/layout/zoom.ts

<!-- done: 18 findings, files read: 4 -->
