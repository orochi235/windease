## An overlap seam can hide a pane before crossing the bury threshold
- where: src/layout/strip/layout.ts:84 (layoutStrip)
- scenario: In a 300px strip with three 160px panes, use overlap, neighbor resizing and overshoot hide. Set the middle pane's minimum width to 100px. Its seam starts at x=230 and reaches the minimum at x=156 because the gaps also move. Drag that seam 90px left in one move. The bury tracker reads 60px of available travel from the pane-width bounds and counts 30px of overshoot, so it arms the default 24px threshold. The pointer has traveled only 16px beyond the actual clamp, so releasing should leave the pane visible.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: design
- cause: pane-width bounds supplied to a seam-travel consumer
- confidence: sure

## A full strip can resize a pane before the grabbed seam without moving that seam
- where: src/layout/strip/drag/travel.ts:53 (shareOut)
- scenario: In a 300px strip with three explicitly sized 100px panes, give the last pane a 100px minimum. Drag the second seam 20px right in default redistribute mode. The last pane cannot give up width, so the first pane shrinks to 80px and the second grows to 120px. The grabbed seam stays at x=200 while the preceding seam moves. The documented full-row gesture holds the preceding panes and should stop at the last pane's floor.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: redistribution takes capacity from panes before the seam
- confidence: sure

## Dragging a seam into overlap mode shrinks its untouched sibling
- where: src/layout/strip/drag/dispatch.ts:217 (dispatchStrip)
- scenario: Put two explicitly sized 100px cards in a 250px overlap strip. Drag the first seam 80px right. The strip stores 180px for the first card and 70px for the second, consuming the available width by shrinking the second card. Overlap mode should keep the second card at 100px and shorten the spacing by 30px. Before the first move enters overlap, the drag applies the squeeze fallback.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: overlap is detected only from pre-drag geometry
- confidence: sure

## An unplaced strip publishes a neighbor endpoint beyond its admission stop
- where: src/layout/strip/layout.ts:84 (layoutStrip)
- scenario: Use neighbor resizing and unplaced overflow in a 300px strip with explicit widths 100px, 250px and 100px, and a 10px step. The middle pane is withheld. The seam after the first pane advertises a 0px minimum and sends a -100px drag on Home. Dispatch stops the first pane at 60px because reaching 50px would admit the withheld middle pane in place of the current neighbor. The separator still publishes 0px as its minimum and never reports reaching its actual stop.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: design
- cause: layout bounds omit the admission constraint enforced on writes
- confidence: sure

## A reveal handle can cover a neighboring live resize seam
- where: src/layout/strip/handles.ts:94 (revealHandles)
- scenario: Use neighbor resizing with overshoot hide in a 204px strip with visible widths 100px, 4px and 100px. Hide two panes between the first and second visible panes and one between the second and third. The reveal packing places handles at x=102–106, x=106–110 and x=110–114. The resize seam after the 4px pane occupies x=102–106, exactly under the first reveal. With the supported `affordanceHitPad={0}` setting on a fresh mount, the later-painted reveal takes the entire pointer target for that resize seam.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: reveal packing reserves space for reveals only
- confidence: sure

## A stepped resize ignores a drag that supplies only the documented pointer target
- where: src/layout/strip/drag/dispatch.ts:75 (dispatchStrip)
- scenario: A headless host lays out two 100px panes with a 10px step and dispatches a drag on the first seam with `payload: { point: { x: 130, y: 20 } }`. This typechecks because the deltas are optional, and the README describes `payload.point` as the target for a stepped seam. Dispatch substitutes a zero delta and returns before reading the point, leaving the seam at 100px instead of moving it to 130px.
- evidence: read
- severity: medium
- fix: none beyond where
- size: line
- cause: incremental-delta guard runs before absolute-target resolution
- confidence: sure

## Files read

src/layout/strip/bounds.ts
src/layout/strip/config.ts
src/layout/strip/drag/dispatch.ts
src/layout/strip/drag/stored.ts
src/layout/strip/drag/travel.ts
src/layout/strip/extent.ts
src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 6 findings, files read: 14 -->
