## Floating controls leave the canvas on its original store
- where: src/react/stories/Floating.stories.tsx:175 (FloatingZone)
- scenario: Open Handle Band and change handleSize or the enabled corners in Ladle. The legend text updates, but the drag and snap behavior keeps its initial settings because Provider captures the first store. On a change to fill mode, Add a pane can write to the new store while the displayed grid remains on the original store.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: rebuilt store passed to a mounted Provider
- confidence: sure

## Narrowing the browser does not rewrap the flow demo
- where: src/react/stories/FlowMode.stories.tsx:108 (FlowVersusPlaced)
- scenario: Leave flow enabled and narrow the browser below 720px. The CSS grid still has a 720px-wide stage and a fixed 720px container viewport, so the demo overflows horizontally while the hint promises the tiles will rewrap.
- evidence: read
- severity: medium
- fix: src/react/stories/capabilities.css
- size: function
- cause: fixed stage and container widths
- confidence: sure

## Pack source tabs describe the original preset after a strategy or width override
- where: src/react/stories/ExoticPack.stories.tsx:123 (Scenarios)
- scenario: Change the Pinterest preset to shelf and set a custom width, then open JSX or Mechanics. The canvas and live stats use the override, but the listings still show the original strategy, and JSX gives the Zone the original width. The viewport prop only reaches the strategy map.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: source tabs receive the unmodified preset
- confidence: sure

## Desktop tab selection is unreachable by keyboard for inactive tabs
- where: src/react/stories/ExoticDesktop.stories.tsx:76 (Tab)
- scenario: Open the Chrome preset and tab to the selected tab. Left and Right do not change tabs, and Tab skips inactive tab labels for the close buttons. Keyboard users cannot activate an inactive tab directly while keeping the current one open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active-only tab stops without keyboard navigation
- confidence: sure

## The desktop top-window readout reports child order instead of stacking order
- where: src/react/stories/ExoticDesktop.stories.tsx:182 (Readout)
- scenario: In GIMP, click a normal window to raise it. The readout reports that window once it is last in childOrder, while the toolbox and layers palettes still draw above it because their placement layer is top.
- evidence: read
- severity: low
- fix:
- size: function
- cause: childOrder tail used as the rendered top window
- confidence: sure

## The active Chrome tab opens offscreen and stays offscreen after fallback
- where: src/react/stories/ExoticDesktop.stories.tsx:92 (TabStrip)
- scenario: Open Chrome with 150 tabs. The body shows Tab 150, but the strip opens at its left edge and its hidden scrollbar gives no visible way to reach the selected tab's close button. Scroll horizontally to close Tab 150 and the active page falls back to Tab 1 while the strip stays at the far end.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: strip scroll position never follows activeId
- confidence: sure

## The zoom control offers hidden panes it cannot zoom
- where: src/react/stories/ExoticStrip.stories.tsx:79 (Zoom)
- scenario: In VS Code with hinted sidebars, bury Explorer using its seam, then select Explorer under Zoomed. Its ID remains in childOrder, so the selector displays Explorer as zoomed even though the strategy excludes hidden children and lays out the remaining panes unzoomed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zoom options include hidden children
- confidence: sure

## The trading desk clips its absolute-positioned tickets on a laptop
- where: src/react/stories/ExoticTrees.stories.tsx:93 (Tree)
- scenario: Open the 4K trading-desk preset on a 1366px-wide screen. The responsive 16:9 root is under 800px high, while the CL ticket and Positions start at y=1300. The nested desktop reports an overflow extent, but the outer zone clips it and the story provides no scroller to reach either window.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-trees.css
- size: function
- cause: desktop overflow placed inside a clipped responsive frame
- confidence: sure

## The Grafana tile badge shows the requested span after layout clamps it
- where: src/react/stories/ExoticGrid.stories.tsx:29 (spanLabel)
- scenario: Open Grafana Node Exporter and inspect Imported panel with w: 30. The grid clamps it to the 24-column dashboard width, but the span badge still shows 30×3 without identifying that as the requested span.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tile badge reads placement input without showing the effective span
- confidence: sure

## Flipping the flow checkbox drops keyboard focus
- where: src/react/stories/FlowMode.stories.tsx:82 (FlowVersusPlaced)
- scenario: Tab to the flow checkbox and press Space. Switching modes remounts the keyed Provider and replaces the focused checkbox along with the canvas, so a second Space cannot toggle it back without first restoring focus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mode key remounts the controls with the store
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 10 findings, files read: 7 -->
