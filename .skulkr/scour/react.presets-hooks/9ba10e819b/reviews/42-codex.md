## Hiding the active root with CSS leaves stale unplaced children in the geometry registry
- where: src/react/focus/usePublishGeometry.ts:300 (usePublishGeometry)
- scenario: A root stack has an inactive tab, then its renderer switches to `display: none` while remaining mounted. The hook removes the root and child rects but keeps the stack's unplaced entry and resets its cleanup reference. Even after unmount, `isPlaced` still returns false for that tab from the removed view instead of returning undefined.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: losing geometry ownership clears the cleanup reference without releasing the entry
- confidence: sure

## CSS-hidden nested containers can publish focus rectangles for invisible panes
- where: src/react/focus/usePublishGeometry.ts:340 (usePublishGeometry)
- scenario: Render a member container with a fixed viewport, then toggle its own shell to `display: none` while its store node and parent placement stay visible. Its zero DOM rect skips the measured-origin branch, but the existing parent rect still lets it publish its children's strategy rects. An invisible descendant remains eligible to be scored using a rectangle even though its container has no rendered box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the rendered-box check applies only to root publication
- confidence: sure

## A withheld fixed-width pane can stay unplaced after room returns
- where: src/react/measure.tsx:84 (unplacedMeasureWidth)
- scenario: A custom strategy gives a text pane a fixed 240px width and admits it when its measured content height fits the remaining space. The pane is last placed in an 800px viewport. After it is withheld and the viewport narrows to 600px, the offscreen measurement width drops to 40px. If space later returns for the height of the text at 240px, the height reported from 40px can still keep the pane unplaced indefinitely.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: every viewport width change is treated as an equal change to the pane's width
- confidence: likely

## Files read
src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 5 -->
