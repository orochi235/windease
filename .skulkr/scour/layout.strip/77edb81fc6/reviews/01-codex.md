## A scroll seam can resize beyond its advertised maximum
- where: src/layout/strip/bounds.ts:45 (rawBoundsFor)
- scenario: In a 300px scroll strip, set A to 300px with a 500px max and B to 100px with a 100px min. The seam after A reports a 200px maximum even while A is 300px. A +50px drag writes 350px and layout honors it. The advertised range should contain the rendered size and describe the same reach as dispatch.
- evidence: read
- severity: medium
- fix: src/layout/strip/layout.ts, src/layout/strip/drag/dispatch.ts
- size: function
- cause: bounds always use the viewport budget while scroll dispatch can use the pane's own maximum
- confidence: sure

## A stepped neighbor seam can move opposite to the pointer
- where: src/layout/strip/drag/dispatch.ts:74 (dispatchStrip)
- scenario: In a 104px strip with step 10 and neighbor resize, let A fill the remainder beside B with explicit width 50px. Layout gives A 54px after rounding and returning the remainder to the only automatic pane. Drag the seam right by 0.5px from its center. Dispatch rounds A to 50px and writes B as 54px, so the seam moves 4px left.
- evidence: read
- severity: medium
- size: line
- cause: rounded neighbor target has no direction check from an off-step base
- confidence: sure

## A one-pixel drag can make an overlap seam jump to the viewport edge
- where: src/layout/strip/drag/dispatch.ts:130 (dispatchStrip)
- scenario: Put two 160px panes with no minimums in a 140px overlap strip. The left pane's trailing seam sits at 160px. A rightward drag asks to grow it, but the 140px viewport ceiling makes the candidate smaller than its current size and the direction guard discards the event. A leftward drag of just 1px instead writes 140px and jumps the seam 20px. Resizing an overlapping row should start from its rendered extent.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/layout.ts
- size: function
- cause: overlap layout honors intrinsic sizes while resize dispatch caps against the viewport
- confidence: sure

## A pane's maximum can arm destruction of its neighbor
- where: src/layout/strip/handles.ts:28 (buryFor)
- scenario: Use neighbor resize and overshoot destroy in a 300px row with A at 100px and max 100px, and B at 200px with min 50px. Drag the seam right past the threshold and release. A's maximum makes the seam report atMax, and buryFor names B, so the host unregisters B even though B is 150px above its floor. A cap on the growing pane should stop travel without arming a bury on the shrinking pane. The same path can hide B under overshoot hide.
- evidence: read
- severity: high
- fix: src/layout/strip/layout.ts, src/layout/strip/bounds.ts
- size: function
- cause: bury victim selection treats either cause of a range endpoint as the victim's floor
- confidence: sure

## A blocked redistribute drag can resize unrelated siblings
- where: src/layout/strip/drag/dispatch.ts:163 (dispatchStrip)
- scenario: In a full 300px row with preferred widths 100, 50, and 150px and a max of 100px on A, drag A's seam right. The clamped width is unchanged, but dispatch stores it explicitly. The row switches from preferred sizing to explicit sizing and gives B and C 100px each. Pushing an already capped seam should leave the row alone.
- evidence: read
- severity: medium
- size: line
- cause: equal-target no-op only applies to stepped rows
- confidence: sure

## Resizing panes can bring a withheld pane back into the same row
- where: src/layout/strip/placed.ts:46 (placedOf)
- scenario: In a 320px strip with overflowMode unplaced, neighbor resize, gap 10px, and preferred widths 150, 150, and 100px, only A and B fit. Drag their seam +20px. Dispatch stores 170 and 130px, after which the admission pass ignores C's preferred width, counts only the new 10px gap, and admits C at 0px with a new seam. The capacity check should continue to recognize the withheld pane's sizing requirement while the existing pair conserves its space.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: design
- cause: intrinsic admission switches modes when the first explicit size is written
- confidence: sure

## A stepped redistribute drag can store a size below the pane's minimum
- where: src/layout/strip/drag/dispatch.ts:138 (dispatchStrip)
- scenario: In a 300px row with step 10, A stored at 105px with min 103px and max 107px and B at 195px, layout keeps A at 105px because no whole step fits its limits. Drag left by 1px. Dispatch first raises the snapped result to 110px for the floor, then lowers it to 100px for the cap. The new explicit 100px is honored below the floor, even though A started above it. A seam with no whole step in range should hold at its current size.
- evidence: read
- severity: medium
- fix: src/layout/strip/step.ts
- size: function
- cause: independent rounds at the floor and cap can invalidate the prior clamp
- confidence: sure

## Shrinking a capped share in a roomy row leaves it at the cap
- where: src/layout/strip/drag/stored.ts:71 (toStored)
- scenario: Use a 400px strip with two panes with shares of 0.5 and maximum widths of 100px. Both render at 100px. Drag the first seam left by 20px. The first share becomes 0.2 and the second stays 0.5. The all-share allocator normalizes the two shares into 400px and hits both caps again, leaving the first pane at 100px. The seam should move left and leave 20px more free space.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: design
- cause: pixel-to-share conversion assumes unfinished fractions can leave space when all shares normalize to fill it
- confidence: sure

## A locked pane can make an apparently enabled neighbor seam refuse every drag
- where: src/layout/strip/layout.ts:87 (layoutStrip)
- scenario: In a 400px neighbor strip, give A and B preferred widths of 80px and C a preferred width of 140px with lock.resize. A's seam advertises only A and B. Moving it +10px would store 90px and 70px, which would make C fill 240px, so pinRest proposes writing its old 140px. The host rejects the proposal because C is locked, but leaves A's seam enabled. The emitted affected panes and the write plan should agree so a visibly enabled seam can move.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts, src/layout/strip/drag/dispatch.ts
- size: design
- cause: advertised neighbor pair excludes panes that the drag must pin
- confidence: sure

## An end-justified stepped seam advertises a keyboard endpoint it cannot reach
- where: src/layout/strip/bounds.ts:114 (trailingBounds)
- scenario: In a 300px end-justified strip with step 10, set both widths to 100px and the second pane's minimum to 85px. The seam at 200px advertises a maximum of 215px. End asks it to move 15px, which dispatch rounds to a trailing width of 90px. The seam stops at 210px and a second End is a no-op even though the bounds still say it can move.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: trailing bounds attach a step without narrowing the attainable trailing extent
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

<!-- done: 10 findings, files read: 14 -->
