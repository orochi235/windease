## A Firefox pinned tab can be dragged out of the leading tab group
- where: src/nuts/strip-scenarios/presets/firefox.ts:9 (firefoxPinned)
- scenario: In the 100-tab story, drag Pinned 1 past Tab 5 before scrolling. The root enables reordering for the pinned tab, and the store moves the pin to the tab's new index. Sticky positioning preserves the moved tab's row coordinate at zero scroll, so Tab 1 can now occupy the first slot. The documented strip keeps pinned tabs in a leading group.
- evidence: read
- severity: medium
- size: design
- cause: the pin guards against other sources taking its slot but the preset leaves the pinned source unrestricted
- confidence: sure

## The acme layout box cannot reorder a window
- where: src/nuts/strip-scenarios/presets/acme.ts:48 (ACME_PRESETS)
- scenario: Drag the purple layout box on the mkfile tag past another window in the acme column story. The box is a CSS pseudo-element, the story's pane has no drag handler, and the strip config leaves reorder disabled. The window stays put despite the preset describing the box as the drag grip for moving a window within the column.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: design
- cause: the visual grip is disconnected from the container's reorder sources
- confidence: sure

## The Slack fixture misses the unequal-floor redistribution it describes
- where: src/nuts/strip-scenarios/presets/slack.ts:24 (SLACK_PRESETS)
- scenario: At the declared 1100px width, the 70px rail and 260px sidebar nominally leave 770px. The 400px and 380px floors require 780px. Strip reserves both floors first and squeezes the rail and sidebar by 10px in aggregate, leaving both fill panes exactly at their floors. A width between 1110px and 1130px would retain the two stored navigation widths and exercise the intended case where one fill pane binds and the other absorbs the adjustment.
- evidence: read
- severity: low
- size: line
- cause: the viewport budget falls below the combined floors and stored navigation widths
- confidence: sure

## Files read

src/nuts/strip-scenarios/helpers.ts
src/nuts/strip-scenarios/index.ts
src/nuts/strip-scenarios/pathological.ts
src/nuts/strip-scenarios/presets/acme.ts
src/nuts/strip-scenarios/presets/blender.ts
src/nuts/strip-scenarios/presets/bloomberg.ts
src/nuts/strip-scenarios/presets/emacs.ts
src/nuts/strip-scenarios/presets/firefox.ts
src/nuts/strip-scenarios/presets/index.ts
src/nuts/strip-scenarios/presets/obsidian.ts
src/nuts/strip-scenarios/presets/photoshop.ts
src/nuts/strip-scenarios/presets/slack.ts
src/nuts/strip-scenarios/presets/tmux.ts
src/nuts/strip-scenarios/presets/vscode.ts
src/nuts/strip-scenarios/presets/xcode.ts

<!-- done: 3 findings, files read: 15 -->
