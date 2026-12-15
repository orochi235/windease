## A reorder preview can select a tab whose panel is inaccessible
- where: src/react/stories/TearOut.stories.tsx:209 (PanelStackTabs)
- scenario: Reload the story, then drag the inactive Paths tab to the left of Layers without releasing. The preview order puts Paths first, so useStack reports Paths as active. Container makes that source panel transparent, inert, and aria-hidden. PanelStackTabs nevertheless sets Paths as the selected tab and omits its hidden placeholder, leaving the tablist with no accessible selected panel. The selection and panel exposed by the tab UI should agree during the gesture.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: preview placement treated as an accessible panel
- confidence: sure

## Worktree rehome can squeeze preserved panels until their controls are unusable
- where: src/react/stories/Workspace.stories.tsx:279 (zoneNode)
- scenario: Leave Keep its panels checked and add and remove worktrees repeatedly. With 24 Notes panels plus Editor rehomed into main, the fixed-height row gives each panel under 7px after the 6px gaps, less than the 13px label font. Labels overlap the layout slots and panels become difficult to identify and drag. The preserved panels need usable space and vertical scrolling when they outgrow the column.
- evidence: read
- severity: low
- fix: src/react/stories/Workspace.stories.tsx, src/react/stories/workspace.css
- size: design
- cause: unbounded rehome into a fixed-height strip with no panel floor
- confidence: sure

## Modified navigation shortcuts activate a tab and cancel browser navigation
- where: src/react/stories/TearOut.stories.tsx:210 (PanelStackTabs)
- scenario: Focus Channels and press Ctrl+Home in a browser where that chord scrolls to the top of the document. The tab strip checks only event.key, prevents the default action, and selects Layers. Unmodified Home should select Layers while Ctrl+Home keeps its document navigation behavior.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: line
- cause: navigation key handler ignores modifiers
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 3 findings, files read: 4 -->
