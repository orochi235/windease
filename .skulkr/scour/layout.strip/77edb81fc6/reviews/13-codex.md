## A redistribute drag can replace its visible neighbor with a withheld pane
- where: src/layout/strip/drag/dispatch.ts:242 (dispatchStrip)
- scenario: In a 300px strip with `overflowMode: 'unplaced'` and fixed widths A=100, B=250, C=100, A and C are visible. Dragging A's seam left by 60px with the default resize mode stores A=40. The next layout admits B at 250px and withholds C, even though the gesture only resized the seam between A and C. The neighbor branch explicitly clamps this same gesture before the admitted set changes.
- evidence: read
- severity: medium
- size: function
- cause: capacity preservation is only applied in neighbor mode
- confidence: sure

## The resize result changes with pointer event size when a strip first begins to overlap
- where: src/layout/strip/drag/dispatch.ts:217 (dispatchStrip)
- scenario: Start with two fixed 100px panes in a 250px strip using `overflowMode: 'overlap'`, with a 400px max on the first pane. One +100px drag event writes widths 200/50, so the second pane shrinks. The same movement in two +50px events ends at 200/100 and overlaps. The roomy branch redistributes beyond the free space while the exactly full branch lets the panes overlap at their requested sizes.
- evidence: read
- severity: medium
- size: function
- cause: overlap is treated as squeeze only in the roomy redistribution path
- confidence: sure

## A redistribute seam can stay stationary while the drag resizes panes on its leading side
- where: src/layout/strip/drag/dispatch.ts:234 (dispatchStrip)
- scenario: Fill a 300px strip with three fixed 100px panes and give C a 100px minimum. Drag the seam after B to the right by 50px. The strategy writes A=50 and B=150 while C holds at 100, keeping the seam at x=200. The pointer can change two widths here even though the seam has no rightward travel available.
- evidence: read
- severity: medium
- fix: src/layout/strip/bounds.ts, src/layout/strip/drag/travel.ts
- size: function
- cause: capacity before the seam counts as capacity for seam travel
- confidence: sure

## An overlap seam's Home key can stop short of the pane's minimum
- where: src/layout/strip/layout.ts:84 (layoutStrip)
- scenario: In a 300px overlap strip with three 160px panes and neighbor resizing, the second seam starts at x=230. Taking its pane to the default zero-width floor sends the seam to x=24, a 206px move. The bounds expose the 160px change in width, so the React separator sends -160 on Home. Dispatch interprets that as seam travel and leaves the pane above its floor.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/travel.ts
- size: function
- cause: bounds report pane width while overlap drag consumes seam travel
- confidence: sure

## A neighbor seam advertises endpoints that its capacity check refuses
- where: src/layout/strip/layout.ts:84 (layoutStrip)
- scenario: In a 300px strip with neighbor resizing, `overflowMode: 'unplaced'`, step 10, and fixed widths A=100, B=250, C=100, the visible A/C seam advertises a minimum of 0. A Home key event targets 0, but dispatch stops at 60 because B would be admitted at widths 50 and below. At 60 the handle still reports that it has room to move toward the advertised minimum.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/dispatch.ts
- size: function
- cause: published bounds omit the admission constraint used in dispatch
- confidence: sure

## Resizing a share can silently convert it to pixels beside an admitted preferred-size pane
- where: src/layout/strip/row.ts:91 (resolveRow)
- scenario: Use a 400px strip with `overflowMode: 'unplaced'` and neighbor resizing. Give A preferred width 100, D fixed width 100, and B and C shares of 0.5 each, in that order. Drag D's seam +20px. The targets are A=100, D=120, B=80 and C=100. The share solver has 180px left, so B could store weight 0.4 beside C's 0.5. The storage calculation instead uses 280px because it excludes A's hinted extent. Both weight calculations miss, so B falls back to fixed 80px and loses proportional resizing.
- evidence: read
- severity: medium
- fix: src/layout/strip/drag/stored.ts
- size: function
- cause: share budget ignores sizes treated as explicit by the solver
- confidence: sure

## A measured turned pane can vanish when its animation reaches upright
- where: src/layout/strip/shape.ts:10 (preferredAxis)
- scenario: A horizontal content strip contains a pane measured at 120x80, with `hints.sizing.h: 'content'`, no preferred width, and a turn animated back to 0. Just before zero, the strip uses the measured box to reserve about 120px. At zero, the main-axis size resolver drops that box and falls back to the default 0px, even though the cross-axis resolver still recognizes its upright shape. The pane disappears at the final frame.
- evidence: read
- severity: medium
- fix: src/layout/strip/extent.ts
- size: function
- cause: footprint sizing uses the predicate for drawing rotation
- confidence: sure

## Hiding and revealing a pane can leave an unrelated resize-locked pane fixed
- where: src/layout/strip/drag/stored.ts:161 (pinRest)
- scenario: Start with three preferred-width 100px panes in a 400px strip, with neighbor resizing, `overshoot: 'hide'`, and C resize-locked. Drag A shut. Preserving C's rendered width during the drag writes a fixed size of 100px to C. The host excludes that lock-preserving write from the set restored when A hides. When A is shown again, C still has the fixed size, so A and B fill 150px each instead of all three returning to 100px with 100px of slack.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/layout/seam-bury.ts
- size: design
- cause: temporary lock-preserving placement writes are omitted from hide restoration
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

<!-- done: 8 findings, files read: 14 -->
