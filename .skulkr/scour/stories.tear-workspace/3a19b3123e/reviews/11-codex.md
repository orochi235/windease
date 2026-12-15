## Every Tear Out tab claims to control the active tab's body
- where: src/react/stories/TearOut.stories.tsx:130 (Tab)
- scenario: Open the story with Layers selected. Channels and Paths both expose an aria-controls relationship to the mounted Layers panel, whose aria-labelledby points only to Layers. Selecting Channels redirects every tab's relationship to Channels instead. Each tab should identify its own panel.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: shared panel ID across distinct tab bodies
- confidence: sure

## The selected Tear Out tab can disagree with the body during a reorder
- where: src/react/stories/TearOut.stories.tsx:146 (PanelStack)
- scenario: In a fresh story, drag Layers past Paths within the tab strip and hold before releasing. The stack has no explicit activeId, so the live preview chooses Channels as the first item in the tentative order and shows its body. The tab strip still marks Layers selected because its useStack call sees the studio layout and falls back to the committed child order. The selected tab should match the body shown during the preview.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab strip reads selection outside the stack layout scope
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 2 findings, files read: 4 -->
