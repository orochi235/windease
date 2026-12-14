## Closing a Chrome tab drops keyboard focus out of the tab strip
- where: src/react/stories/ExoticDesktop.stories.tsx:136 (TabStrip)
- scenario: In the Chrome preset, Tab to a tab's Close button and press Enter → unregistering the tab removes the focused Close button, leaving focus on the document body even though neighboring tabs remain. Focus should move to a remaining tab so keyboard navigation can continue from the same tab strip.
- evidence: read
- severity: medium
- size: function
- cause: no focus handoff after removing the focused button
- confidence: sure

## The Chrome preset opens with its active tab scrolled out of sight
- where: src/react/stories/ExoticDesktop.stories.tsx:119 (TabStrip)
- scenario: Choose or reset Chrome with 150 tabs → the 1024px tab strip starts at scrollLeft 0, while the active tab is number 150 and each tab is at least 28px wide. The active page is visible, but its selected tab and Close button are thousands of pixels offscreen. The strip should reveal its initial active tab.
- evidence: read
- severity: medium
- size: function
- cause: no scroll synchronization on initial tab selection
- confidence: sure

## The Chrome preset promises a neighboring tab after close but jumps to the first
- where: src/react/stories/ExoticDesktop.stories.tsx:136 (TabStrip)
- scenario: Close active Tab 150 in the Chrome preset → the story picks Tab 1, as e2e/exotic-desktop.spec.ts explicitly expects. The story description says closing the active tab makes a neighboring tab active, which would be Tab 149.
- evidence: read
- severity: medium
- fix: src/nuts/overlap-scenarios/presets/chrome.ts, e2e/exotic-desktop.spec.ts
- size: line
- cause: the Chrome preset leaves the stack fallback at first
- confidence: sure

## The Windows 3.1 story describes double-click restore but restores on the first click
- where: src/react/stories/ExoticDesktop.stories.tsx:283 (PresetView)
- scenario: Click a minimized Windows 3.1 icon once → the native click affordance restores the window immediately, although the preset description tells the reader that restoring takes a double-click.
- evidence: read
- severity: low
- fix: src/nuts/overlap-scenarios/presets/win31.ts
- size: line
- cause: preset instructions describe double-click but the rendered control dispatches native click
- confidence: sure

## Tree stacks expose tabs that ignore the tablist navigation keys
- where: src/react/stories/ExoticTrees.stories.tsx:44 (TreeTab)
- scenario: In the Golden Layout story, focus a tab by keyboard and press Left or Right → the tab remains selected and focus stays on the same button. Each tab is a sequential tab stop, so Tab traverses every tab instead of entering at the active tab and continuing past the tablist. The horizontal tablist should support arrow-key navigation among its tabs.
- evidence: read
- severity: medium
- size: function
- cause: tab buttons only wire click activation
- confidence: sure

## Floating can start the legend in a corner that the story disables
- where: src/react/stories/Floating.stories.tsx:69 (useZoneStore)
- scenario: Enable only top-right in the corner args → the story rebuilds the store and reports top-right as the snapping corner, but the legend opens anchored bottom-left. The wrapper still seeds its default bottom-left anchor because the story passes the enabled list only to the drag-time snap filter.
- evidence: read
- severity: low
- size: line
- cause: initial anchor is independent of enabled corners
- confidence: sure

## Narrowing a Dockview stack makes trailing tabs unreachable by pointer
- where: src/react/stories/ExoticTrees.stories.tsx:73 (TabStrip)
- scenario: Open Dockview and drag the split seam left of the Outline/Timeline stack right until the stack is narrower than its two tab labels → Timeline gets clipped because the tab buttons cannot shrink and the strip hides overflow without a pointer scrolling mechanism. The panel still belongs to the stack, but the user can no longer click or drag its tab.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-trees.css
- size: line
- cause: fixed-content tab widths in a clipped strip
- confidence: likely

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 7 findings, files read: 7 -->
