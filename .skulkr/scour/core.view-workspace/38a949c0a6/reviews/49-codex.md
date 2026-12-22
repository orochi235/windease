## A 45-degree rotation makes the empty corners of fragmented boxes count as hits
- where: src/view-dom.ts:394 (pointInElementBox)
- scenario: Put a wrapping inline drop target inside a wrapper rotated 45 degrees. A point just inside the upper-left corner of a non-square line fragment's screen bounding box can be outside the rotated fragment itself. At 45 degrees the absolute-coefficient system in fragmentBoxSize is singular, so the fallback accepts the point and the preview can treat it as inside the target.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: axis-aligned hit fallback for ambiguous fragment dimensions
- confidence: sure

## Two saved side panes each absorb the entire surplus beyond the center pane's maximum
- where: src/workspace.ts:334 (workspaceSizing)
- scenario: A 500px row measures 150px left, 200px flexible center, 150px right. The center has maxSize.w = 200 and each outer root has a seam that sizes itself. Restore hints.size.w = 100 on both outer roots. The saved pair leaves 300px for the center, so the outer panes need to take back 100px in total. The shared budget leaves both saved sizes at 100px, then each projected pair independently assigns the full 100px surplus to its own outer pane. The returned widths are 200px and 200px, leaving the center 100px even though 300px across the outer panes would satisfy every bound and stay closer to both saved sizes. Re-measuring those widths repeats the same result.
- evidence: read
- severity: medium
- fix: src/workspace.ts, src/layout/resize.ts
- size: function
- cause: center ceiling applied independently after shared sizing
- confidence: sure

## Dragging a constrained sidebar reapplies the shared shrink to the drag result
- where: src/workspace.ts:724 (dispatchWorkspaceSeam)
- scenario: In a 400px row with a flexible center at its 100px minimum, set both sidebars' saved widths to 200px. The shared budget renders each sidebar at 150px. Move the left seam 10px left. Dispatch stores the reached width of 140px, but the next arrange scales the new request of 140px and the right sidebar's saved request of 200px into the same 300px budget. The left sidebar jumps to about 124px and the right sidebar grows to about 176px while the center stays at its floor. The held seam should follow the 10px gesture with the right sidebar held at its current extent.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: design
- cause: rendered drag extent is written as an unprojected saved size
- confidence: sure

## Files read

src/trace.ts
src/turn-dom.ts
src/view-dom.ts
src/view.ts
src/workspace.ts

<!-- done: 3 findings, files read: 5 -->
