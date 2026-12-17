## The Repel story's intermediate drift setting behaves like zero drift at the default gap
- where: src/react/stories/Repel.stories.tsx:172 (Repel.argTypes)
- scenario: Leave gap at 8 and choose drift 60. Add multiple windows at one anchor, then try the other anchors. A collision at the same anchor needs at least 80px of movement (72px height plus 8px gap), and windows requested at different anchors already clear one another. The intermediate setting always gives the same placements as drift 0 at the default gap, so it cannot demonstrate windows moving within a finite limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: finite drift choice below the minimum displacement
- confidence: sure

## Chromium can scroll the dock in the off mode during a drag from the pane title
- where: src/react/stories/Scrolling.stories.tsx:136 (paneChrome)
- scenario: In Chromium, select the off ramp, press on the text of the first pane's title, and carry the pointer to within about 10px of the scroller's bottom edge. The title text is selectable, and Chromium's native selection autoscroll can scroll the dock even with the library ramp disabled. The existing scrolling fixture calls out this behavior and keeps the pointer farther from the edge. The demo should prevent native selection on its draggable surface so the off ramp can be tried at the edge.
- evidence: read
- severity: medium
- fix: src/react/stories/capabilities.css
- size: line
- cause: selectable text on the drag surface
- confidence: likely

## The Unsplit button stays enabled when there is no group to dissolve
- where: src/react/stories/SplitOperation.stories.tsx:183 (SplitAndUnsplit)
- scenario: Open the story and press Split X. The root is already a horizontal strip, so the split adds a sibling without creating a group. Unsplit is still enabled, but pressing it silently does nothing. The control should indicate when there is no group it can dissolve, including before the first split and after the last group is dissolved.
- evidence: read
- severity: low
- fix:
- size: function
- cause: button availability ignores the live group list
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 3 findings, files read: 7 -->
