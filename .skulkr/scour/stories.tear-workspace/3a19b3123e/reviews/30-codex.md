## Switching Zoom Frame between Container and Zone modes breaks the layout
- where: src/react/stories/ZoomFrame.stories.tsx:200 (InScrollers)
- scenario: Turn preset on from the default story. Provider retains the imperative store, so Zone throws when it sees its ID already registered imperatively. Starting in preset mode and turning it off leaves Container in the original declarative store as the Zones unregister. Each mode should use the store built for it.
- evidence: read
- severity: medium
- size: line
- cause: Provider mount identity ignores preset
- confidence: sure

## Zoom Frame's shadow example omits the preset stylesheet
- where: src/react/stories/ZoomFrame.stories.tsx:181 (ShadowHost)
- scenario: Open InScrollers in preset mode. The shadow case gets its per-case width and height rule, but the document-level stylesheet import cannot style the Zone and Panel elements inside the shadow root. The preset's baseline clipping and full-height panel chrome are missing there while the other preset cases receive them.
- evidence: read
- severity: low
- size: function
- cause: stylesheet outside the shadow root
- confidence: sure

## Holding Shift+Enter can tear a tab out and dock it again on the same press
- where: src/react/stories/TearOut.stories.tsx:282 (PanelStackTabs)
- scenario: Hold Shift+Enter on a selected tab until Enter repeats. The first keydown floats it and transfers focus to Dock. In browsers that activate a focused button on repeated Enter keydowns, the next keydown activates Dock even though Shift is still held, and focus returns to the tab, which can tear again on the following repeat. One shortcut press should float the tab once.
- evidence: read
- severity: low
- size: function
- cause: focus transfer exposes Dock to the tear shortcut's repeated keydowns
- confidence: likely

## Cloth card art floats above the declared ground line
- where: src/react/stories/board-art.ts:93 (MOTIFS.cloth)
- scenario: Deal a generated Dish Towel or Bath Mat. Its silhouette ends around y=84 while the art renderer aligns the y=100 ground line at the bottom, leaving a visible gap beneath the object. The motif contract says it should sit on the ground.
- evidence: read
- severity: low
- size: line
- cause: silhouette ends above y=100
- confidence: sure

## Scaling a story frame makes the strategy map undercount group chrome
- where: src/react/stories/map-insets.tsx:61 (useReportMapInsets)
- scenario: Put the Exotic Grid story under a host with transform: scale(0.5), then open its strategy map. A group title that takes 20 layout pixels reports a 10-pixel top inset from getBoundingClientRect. StrategyMap subtracts 10 from a layout-space height and draws the children too high in the group. Border and scrollbar terms in the same calculation still use unscaled DOM dimensions.
- evidence: read
- severity: low
- size: function
- cause: screen-space offsets mixed with layout-space sizes
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/ZoomFrame.stories.tsx
src/react/stories/board-art.ts
src/react/stories/map-insets.tsx
src/react/stories/nearestDropRect.ts

<!-- done: 5 findings, files read: 7 -->
