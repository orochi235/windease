## A single fast drag past the floor fails to arm the custom seam
- where: src/react/stories/CustomSeam.stories.tsx:112 (GripSeam)
- scenario: Drag the Files–Editor seam 200px right in one pointer move and release. Editor reaches its 80px floor after 160px, leaving 40px of overshoot against a 24px threshold. The grip never arms because the move began off the bound and does not supply the remaining travel to `trackBury`. Editor should close on release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing travelToEnd
- confidence: sure

## Reversing an armed custom seam can still close the pane after it leaves its floor
- where: src/react/stories/CustomSeam.stories.tsx:109 (GripSeam)
- scenario: Push the Files–Editor seam to Editor's minimum and then another 40px to arm it. Reverse by 8px and release. The resize moves away from the clamp and grows Editor, but the overshoot only drops to 32px, so release still destroys Editor. Moving the seam off the floor should disarm it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reverse resize preserves overshoot
- confidence: sure

## A returning Later card previews in Later and lands in Now
- where: src/react/stories/CustomStrategy.stories.tsx:49 (lanesStrategy.layout)
- scenario: Drag Payroll from Later to Inbox, then hover it over Board again. The preview input carries Payroll's preserved Later placement, so the layout opens a slot in Later. The drop resolver and land hook use Now for that same arrival, so the committed card jumps columns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview uses the outgoing lane
- confidence: sure

## Reordering the Sliver makes its custom insertion fallback choose the wrong side
- where: src/react/stories/DeclarativeDrop.stories.tsx:77 (noStackOnSlivers)
- scenario: Move Sliver to the first slot, then drag Bravo onto the left half of Sliver's middle stack band. ZoneShell preserves imperative DOM order while layout moves the panes, and the custom resolver receives that DOM order. The midpoint fallback sees Alpha's midpoint first and inserts before Alpha, to the right of Sliver. The drop should insert to the left of Sliver.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: midpoint scan over unsorted rectangles
- confidence: sure


## Resizing a stack can clip its tabs out of pointer reach
- where: src/react/stories/DeclarativeDrop.stories.tsx:99 (Tabs)
- scenario: In Drop Intent, stack Alpha and Bravo and drag the seam against Charlie until the stack is about 50px wide. The generated group has no minimum width for its tab controls. The fixed single-row tablist runs out of the stack's slot and clips or falls behind Charlie, so the second tab cannot be clicked. The stack needs a reachable tab control for each child at every width its seam permits.
- evidence: read
- severity: medium
- fix: src/react/stories/declarative-drop.css
- size: function
- cause: tab strip has no narrow-width handling
- confidence: sure

## Restoring an icon can leave the restored window's controls behind another window
- where: src/react/stories/Desktop.stories.tsx:137 (DesktopWindow)
- scenario: In Icon Minimize, raise win-1 and minimize it. Click win-3 to raise it, then click win-1's icon to restore it. The icon button only clears the minimized flag, so win-1 stays below win-3 and its title-bar control is covered. Restoring from the icon should bring the restored window forward like a click on its ordinary chrome.
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon activation bypasses the focus-and-raise path
- confidence: sure

## The Behavior minimize glyph overlaps the resize area
- where: src/react/stories/Desktop.stories.tsx:345 (behaviorChrome)
- scenario: With the default resizable Behavior settings, the minimize hotspot ends 12px from the right edge to clear the resize corner. The CSS positions the glyph's 18px box only 5px from the right edge. A press on the right side of the drawn control misses minimize and can hit the resize affordance. The drawn control and its button should occupy the same area.
- evidence: read
- severity: low
- fix: src/react/stories/desktop.css
- size: function
- cause: fixed glyph alignment ignores live control geometry
- confidence: sure

## Files read
src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 7 findings, files read: 5 -->
