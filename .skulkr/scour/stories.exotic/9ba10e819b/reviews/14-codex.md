## Desktop reports a minimized icon as the top window after all windows are minimized
- where: src/react/stories/ExoticDesktop.stories.tsx:289 (ReportTopWindow)
- scenario: Select Windows 3.1 Minimized Icons and minimize Program Manager and File Manager. The desktop contains only icons, but the Top window readout displays the ID of one of the minimized applications. It should be empty until a window is restored.
- evidence: read
- severity: low
- fix:
- size: line
- cause: icon filtering ignores windows minimized into the icon layer
- confidence: sure

## Adding a pane after splitting pane 2 attempts to register a duplicate ID
- where: src/react/stories/Floating.stories.tsx:137 (addPane)
- scenario: Open Snap Fill, click Split pane 2, or undo it, then click Add a pane. The root has three direct panel children because panel-2 moved into the split group. The count-derived ID is panel-4, which already exists, so registration throws instead of adding pane 5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ID allocation counts direct panels even when a split nests one
- confidence: sure

## Inactive stack tabs point to panels that are absent from the DOM
- where: src/react/stories/ExoticDesktop.stories.tsx:83 (Tab)
- scenario: Open Chrome with 150 Tabs or the Sway Workspace story and inspect any inactive tab. Its aria-controls references a panel ID, but the store-driven Container renders only the placed child and there is no hidden panel for the inactive tab. The reference should resolve to a panel or be omitted until it exists.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticTrees.stories.tsx
- size: line
- cause: tab-to-panel references ignore whether the panel is mounted
- confidence: sure

## A Photoshop stack keeps its old tab selected while previewing a different pane
- where: src/react/stories/ExoticDesktop.stories.tsx:233 (tabs chrome)
- scenario: Drag the floating Color panel into the Photoshop Layers group and pause over the stack body before releasing. The stack previews the incoming panel in place of Layers, while the sibling TabStrip still reads the committed active ID and marks Layers selected. The strip should reflect the body's preview so that it does not select a tab whose panel has disappeared.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the tab strip is outside the previewing container's layout context
- confidence: sure

## A tree stack loses its tab stop while previewing an incoming pane
- where: src/react/stories/ExoticTrees.stories.tsx:99 (TabStrip)
- scenario: Drag a title from an i3 split over a tab stack that previews the dropped pane. The scoped stack model has no activeId while it shows a preview without a corresponding tab, and every existing label gets tabIndex -1. Tabbing past the stack during the preview skips the tablist; one existing tab should remain the tab stop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: roving tab stop depends on a selection that can be absent during preview
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 5 findings, files read: 7 -->
