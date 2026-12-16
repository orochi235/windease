## Coincident sticky seams overlap again once they stick
- where: src/layout/strip/handles.ts:187 (stickTo)
- scenario: In a scrolling row with no gap, put a 60px sticky pane before a sticky pane with explicit width 0, then add a wide scrolling pane. Layout slices the two coincident seams into separate 2px handles at x=58 and x=60. At scroll x=10 both handles stick at x=68 because both receive inset 58. One seam covers the other instead of each keeping its own pointer target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sticky inset ignores the seam slice's offset
- confidence: sure

## A relocated reveal handle can cover the live seam with its pointer target
- where: src/layout/strip/handles.ts:130 (revealHandles)
- scenario: In a 104px neighbor strip with overshoot 'hide', use visible panes of widths 100px and 4px, with a hidden pane between them. The live seam occupies x=98–102. There is only 2px on its right, so packing moves the 4px reveal to x=94–98 and keeps its rightward direction. The default React hit pad extends the reveal to x=102. On initial render that reveal is painted after the seam and catches presses anywhere on the visible seam. Both handles should remain grabbable at their drawn positions.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: reveal packing reserves visible seam rectangles but the binding pads into them
- confidence: sure

## The step remainder moves a pixel-sized pane off its grid beside a preferred-size pane
- where: src/layout/strip/step.ts:105 (stepped)
- scenario: In a 103px row with overflowMode 'unplaced' and step 10, give the first pane preferred width 53 and the second pane placement.size.w of 50. Both are admitted and snap to 50. The second pane takes the remaining 3px, so its pixel size renders as 53 while the preferred-size pane renders as 50. The documented remainder goes to the last pane without a pixel size, which would keep the second pane at 50.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remainder priority treats preferred sizing as stored pixels
- confidence: sure

## Headless focus succession can choose a pane that always renders at zero width
- where: src/layout/strip/strategy.ts:66 (shownChildren)
- scenario: Attach a strip host before it has a viewport. Use fill false and defaultItemSize 0, with a hintless sibling before a sibling with a positive stored width. The hintless sibling passes shownChildren's no-viewport filter, so focus succession can choose it. It renders at width 0 even after a viewport arrives because the configured default is a zero-pixel request. The no-viewport query should exclude that sibling just as it excludes a sibling with a stored zero width.
- evidence: read
- severity: medium
- fix: src/layout/strip/row.ts
- size: function
- cause: headless visibility ignores the default pixel request
- confidence: sure

## Files read

src/layout/strip/handles.ts
src/layout/strip/index.ts
src/layout/strip/layout.ts
src/layout/strip/placed.ts
src/layout/strip/row.ts
src/layout/strip/shape.ts
src/layout/strip/step.ts
src/layout/strip/strategy.ts

<!-- done: 4 findings, files read: 8 -->
