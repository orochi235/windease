## Figma clips the frames above and left of the canvas origin
- where: src/react/stories/ExoticDesktop.stories.tsx:288 (PresetView)
- scenario: Open Figma Canvas and scroll the frame all the way up and left. The wrapper scrolls to the Cover frame's coordinates, but Cover lies entirely at negative x and y relative to the inner Container. Its windease-zone class clips it there, so the visitor sees blank space where the frame should be visible and draggable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scroll wrapper and inner canvas both clip
- confidence: sure

## Closing the focused Chrome tab control loses keyboard focus
- where: src/react/stories/ExoticDesktop.stories.tsx:136 (TabStrip)
- scenario: Focus the Close Tab 150 button with Tab and activate it with Enter. The handler unregisters the tab and removes the focused button. Tab 1 becomes active, but nothing focuses it or an adjacent close button, so the next keystroke has no tab-strip target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no focus handoff when removing the focused control
- confidence: sure

## The Trees story clips tabs that no longer fit in their group
- where: src/react/stories/ExoticTrees.stories.tsx:74 (TabStrip)
- scenario: Open Dockview and shrink the right-hand Outline and Timeline group with the adjacent seam, or narrow the story viewport. The horizontal strip contains fixed-content-width buttons in an overflow-hidden box. Once Timeline falls entirely beyond the edge, there is no visible label or pointer control to select or drag it. Tabs should remain reachable when their group narrows.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-trees.css
- size: line
- cause: nonshrinking tab buttons in a clipped strip
- confidence: sure

## Flow mode clips the last card at phone widths
- where: src/react/stories/FlowMode.stories.tsx:113 (FlowVersusPlaced)
- scenario: Leave flow mode enabled and narrow the stage to 280px. The five cards rewrap to one column, requiring 498px for five 90px rows, four 8px gaps and vertical padding. The stage stays 460px tall and the zone clips overflow, so the bottom of Echo cannot be viewed by scrolling the page. The demo should accommodate the wrapped grid.
- evidence: read
- severity: low
- fix: src/react/stories/capabilities.css
- size: line
- cause: clipped fixed-height stage around wrapping rows
- confidence: sure

## The selected Chrome tab starts outside the visible strip
- where: src/react/stories/ExoticDesktop.stories.tsx:114 (TabStrip)
- scenario: Open or reset Chrome with 150 tabs. Tab 150 is selected and its page is shown, but the strip starts scrolled to Tab 1. At a minimum width of 28px per tab, Tab 150 is far beyond the 1024px viewport. The only scroll-into-view path is focusing a tab during arrow navigation, so the active tab and its close control remain out of view until the visitor scrolls or moves focus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab-strip scroll is never synchronized with the initial selection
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
