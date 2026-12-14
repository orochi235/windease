## The desktop readout calls an image window the top window while the Layers dock remains above it
- where: src/react/stories/ExoticDesktop.stories.tsx:182 (Readout)
- scenario: Pick GIMP 2.8 and click photo.jpg in its exposed body. The readout shows gimp-img-2 as the top window, even though the Layers dock still covers it at their overlap. The readout should reflect the rendered layer order.
- evidence: read
- severity: low
- fix: e2e/exotic-desktop.spec.ts
- size: function
- cause: child order used as stacking order
- confidence: sure

## Desktop tabs cannot be selected by keyboard in the Chrome preset
- where: src/react/stories/ExoticDesktop.stories.tsx:76 (Tab)
- scenario: Pick the Chrome preset and tab to its selected tab. Arrow keys cannot select a neighbor and Tab skips every inactive tab. A keyboard user should be able to focus and select another tab.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: roving tab index without keyboard navigation
- confidence: sure

## Pack's JSX and Mechanics tabs describe the preset strategy after a strategy override
- where: src/react/stories/ExoticPack.stories.tsx:123 (Scenarios)
- scenario: Override the Pinterest preset to Shelf and open JSX or Mechanics. The canvas and stats use Shelf, but those tabs show the original strategy because PresetCode receives the original preset. Those tabs should describe the effective configuration that produced the displayed packing.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticPack.stories.tsx
- size: line
- cause: original preset passed to code listing
- confidence: sure

## The active Chrome tab opens outside the visible tab strip
- where: src/react/stories/ExoticDesktop.stories.tsx:91 (TabStrip)
- scenario: Open the 150-tab Chrome preset. It selects tab 150, but the tab strip starts at its left edge and each tab is at least 28 px wide. Its visible tabs therefore show no selection. The story should bring the active tab into view when it opens or when closing a tab changes the selection.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: tab scroll position never follows selection
- confidence: sure

## The Strip zoom selector offers a hidden pane as a zoom target
- where: src/react/stories/ExoticStrip.stories.tsx:79 (Zoom)
- scenario: In the hinted VS Code preset, bury Explorer using its seam, then choose Explorer in the Zoomed selector. The selector says Explorer is zoomed and the layout still shows the ordinary split because the strategy ignores a hidden zoom target. The selector should offer only visible targets and show the effective zoom.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticStrip.stories.tsx
- size: function
- cause: selector reads child order and raw config without visibility
- confidence: sure

## Dragging a Dockview tab by its label never starts a drag
- where: src/react/stories/ExoticTrees.stories.tsx:28 (TabStrip)
- scenario: In the Dockview preset, drag the visible util.ts tab toward the Terminal group as described in the preset. The label only handles clicks. The reorder handle lives on the active pane's inner title, so the tab label cannot drag and an inactive tab must be activated before the story exposes any handle for it.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticTrees.stories.tsx
- size: function
- cause: tab labels missing drag handle wiring
- confidence: sure

## Floating's live story controls update the instructions while leaving the canvas on its old settings
- where: src/react/stories/Floating.stories.tsx:175 (FloatingZone)
- scenario: In Handle Band, change the handleSize story arg from 24 to 0. The legend says whole panel and a fresh Store is constructed, but the mounted Provider still uses its original Store and the drag target keeps its 24px band. The canvas and legend should agree after a control change.
- evidence: read
- severity: medium
- fix: src/react/stories/Floating.stories.tsx
- size: line
- cause: store capture on Provider mount
- confidence: sure

## The Flow demo keeps a fixed grid width when the window narrows
- where: src/react/stories/FlowMode.stories.tsx:109 (FlowVersusPlaced)
- scenario: Narrow the story window below 720px in flow mode. The stage has a fixed 720px width and Container has an inline 720px width from viewport. CSS auto-fit therefore keeps laying out the same columns and the canvas overflows instead of rewrapping as the story promises.
- evidence: read
- severity: medium
- fix: src/react/stories/capabilities.css
- size: function
- cause: fixed stage and viewport widths
- confidence: sure

## Toggling flow mode by keyboard discards focus
- where: src/react/stories/FlowMode.stories.tsx:82 (FlowVersusPlaced)
- scenario: Tab to the mode checkbox and press Space. Switching mode replaces the keyed Provider subtree including the focused checkbox, so focus leaves the control and pressing Space again cannot toggle back. The mode switch should preserve focus on the checkbox.
- evidence: read
- severity: low
- fix: src/react/stories/FlowMode.stories.tsx
- size: function
- cause: mode control inside the remounted subtree
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 9 findings, files read: 7 -->
