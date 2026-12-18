## The Properties map lays out iPhone icons in the space occupied by the group headers
- where: src/react/stories/StrategyMap.tsx:79 (mapTree)
- scenario: Open the iPhone home screen preset in Exotic Grid. The live Home Screen and Dock icon grids start below their headers, but the Properties map starts both grids at the top of their group's outer placement. The Dock is also laid out against the full 100px pane instead of the smaller body. ExoticGrid's GroupFrame renders the header above the body for both groups, while PresetView supplies map insets only for the Windows 10 presets.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticGrid.stories.tsx
- size: function
- cause: map insets omit existing grid group chrome
- confidence: sure

## The unplugged-monitor map shows the clipped part of Xcode
- where: src/react/stories/StrategyMap.tsx:89 (mapTree)
- scenario: Open the Unplugged Second Monitor preset in Exotic Desktop. Its 1600×1000 Xcode window exceeds the 1280×800 display. The story fits the display to width in a clipping frame, but the diagram draws the entire Xcode rectangle and expands its viewBox around it. The diagram should show the visible portion, as it does for the Amiga clipping preset.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: clipping inferred only from strategy options
- confidence: sure

## The Docs tab strip clips titles at larger text sizes
- where: src/react/stories/TabStack.stories.tsx:124 (TabStrip)
- scenario: Open Show and Fallback with an increased browser minimum font size, such as 20px. Docs initially shares the 660px strip with Notes and TODO, leaving about 209px for README, LICENSE, and CHANGELOG. The unbreakable titles plus button padding exceed that width. The tab row has no scrollbar and the outer stack clips it, so the rightmost label can be cut off even though its tab can be selected with the keyboard.
- evidence: read
- severity: low
- fix: src/react/stories/tab-stack.css
- size: line
- cause: unscrollable tab row inside clipping chrome
- confidence: likely

## Arrow keys navigate from the selected tab when focus remains on a different tab
- where: src/react/stories/TabStack.stories.tsx:95 (tabKeys)
- scenario: In Show and Fallback, put keyboard focus on LICENSE, then activate README with a pointer click that leaves DOM focus on LICENSE. ArrowRight should go from the focused LICENSE tab to CHANGELOG. The handler starts from the selected README tab instead, so it moves back to LICENSE. The Zoom story has the same assumption when switching tabs in stack mode.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: function
- cause: navigation index is derived from selection instead of the key event target
- confidence: likely

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 4 findings, files read: 4 -->
