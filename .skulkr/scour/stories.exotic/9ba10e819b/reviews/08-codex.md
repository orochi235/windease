## Chrome's selected tab starts offscreen on a narrow story viewport
- where: src/react/stories/ExoticDesktop.stories.tsx:112 (TabStrip)
- scenario: Open Chrome with 150 tabs in a story viewport narrower than the 1024px preset. The effect scrolls Tab 150 to the right edge of the 1024px strip, but the outer frame clips that edge and starts scrolled all the way left. The selected tab and its close button should start within the visible part of the frame.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-desktop.css
- size: function
- cause: active-tab reveal measures the inner strip without accounting for the outer scrollport
- confidence: sure

## The Windows 8 grid scrollport extends past the story viewport
- where: src/react/stories/ExoticGrid.stories.tsx:186 (PresetView)
- scenario: Open the 1366px-wide Windows 8 Start screen in a 900px-wide browser. The story fixes the scrollport itself at 1366px inside a fit-content frame, so part of the Start screen lies in document overflow. Scrolling the Start screen can only reach its own overflow and cannot bring that part fully into the browser viewport. The scrollport should fit the available width while the grid retains its designed layout dimensions.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-grid.css
- size: function
- cause: the designed canvas width is applied to the scrollport
- confidence: sure

## Top Layer never exercises stacking over another floating item
- where: src/react/stories/Floating.stories.tsx:256 (TopLayer)
- scenario: Open Top Layer with the legend overlapping the grid and set its layer to false. The legend still draws and captures pointer hits above every pane because floating always stacks its only floating item above the tiled layer. The demo needs an overlapping normal floating peer to make the top-layer choice observable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the scene contains a single floating item
- confidence: sure

## Shrinking an i3 stack clips its lower tab buttons
- where: src/react/stories/ExoticTrees.stories.tsx:77 (TabStrip)
- scenario: In Sway Workspace, drag the seam below htop downward until the stack with irssi, weechat, and neomutt has less height than three title bars. The stack strategy divides the available band among all three tabs, but the story gives every button the full configured height inside clipped chrome. The lower buttons become unreachable by pointer even though the strategy has reserved space for them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stacked tab chrome uses configured height instead of the clamped band geometry
- confidence: sure

## The Trees layout map uses a different viewport from the live canvas
- where: src/react/stories/ExoticTrees.stories.tsx:186 (Tree)
- scenario: Resize the browser while viewing Sway Workspace or Golden Layout. The canvas measures the responsive frame, but the Properties map keeps laying out the tree at the preset's original dimensions. The map can show full-height tabs and positive pane extents while the live frame has clamped the tabs or squeezed the panes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the measured canvas viewport is omitted from PresetCode
- confidence: sure

## The flow comparison clips the last pane when it rewraps to one column
- where: src/react/stories/FlowMode.stories.tsx:107 (FlowVersusPlaced)
- scenario: Narrow the story until the stage is 300px wide. With flow enabled, five 90px rows, four 8px gaps, and 16px of vertical padding require 498px. The stage stays 460px tall and the zone clips overflow, cutting off the bottom of Echo with no scrolling surface. Flow should keep all five panes visible or reachable after rewrapping.
- evidence: read
- severity: low
- fix: src/react/stories/capabilities.css
- size: function
- cause: fixed-height clipping frame around a responsive grid
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 6 findings, files read: 7 -->
