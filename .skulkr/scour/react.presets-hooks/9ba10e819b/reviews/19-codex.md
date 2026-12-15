## Restoring a surviving renderer's unplaced list skips the change notification
- where: src/react/focus/usePublishGeometry.ts:177 (usePublishGeometry)
- scenario: Mount two views of the same nested flowed-page container, showing page two. Set the viewports so one fits two items per page and the other fits four, giving the views disjoint visible panes. Unmount the view that last published its unplaced list. Cleanup deletes its list and commits, then refreshes the surviving view. The surviving view restores its cached list reference but does not commit because it still owns all its pane rectangles. Subscribers see the removal and miss the restoration.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unplaced changes are compared with the writer's cache instead of the live registry
- confidence: sure

## Window resize leaves nested geometry stale when only an inner inset changes
- where: src/react/focus/usePublishGeometry.ts:89 (usePublishGeometry)
- scenario: Give a root and its nested Container fixed viewports. Use a media query to change the nested Container's margin inside its placement wrapper when the window narrows. The root and wrapper keep the same bounds, and the nested Container moves without resizing. The window handler republishes only the root, whose published rectangles are unchanged, so subscribers and direct geometry reads keep the old positions of the nested panes until another refresh runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport resize refreshes the root without remeasuring nested publishers
- confidence: sure

## Published pane positions omit a left-side scrollbar
- where: src/react/focus/usePublishGeometry.ts:215 (usePublishGeometry)
- scenario: Use an RTL layout shell with a classic vertical scrollbar on its left edge. A pane positioned at local x=0 begins inside the scrollbar, but geometry starts it at the left border plus the border width. The reported pane is a scrollbar width left of its drawn position, so spatial navigation across this shell and its neighbors can score the panes incorrectly.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the border width omits the scrollbar inset
- confidence: likely

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- src/react/presets.tsx is absent at e1de0e548cf3335f2e133675cbe63b23c24125e9. -->
<!-- done: 3 findings, files read: 4 -->
