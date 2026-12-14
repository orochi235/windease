## Floating controls update a store the demo never renders
- where: src/react/stories/Floating.stories.tsx:175 (FloatingZone)
- scenario: Change the handle size or allowed corners in Ladle. The chrome and hint update, but Provider captures the first store, so the handle and snapping keep their original behavior. In SnapFill, changing a store-building arg and then clicking Add a pane writes to the replacement store while the displayed grid keeps using the original one.
- evidence: read
- severity: medium
- size: function
- cause: unkeyed Provider with a replacement store
- confidence: sure

## The packing code sample ignores the live strategy and width
- where: src/react/stories/ExoticPack.stories.tsx:123 (Scenarios)
- scenario: Select a packer other than the preset's own, change width, and open JSX. The demo and stats use both selections, but the JSX still names the original strategy and viewport. The viewport override prop updates the Properties map only.
- evidence: read
- severity: medium
- size: line
- cause: original preset passed to PresetCode
- confidence: sure

## Narrowing the browser does not rewrap the flow demo
- where: src/react/stories/FlowMode.stories.tsx:108 (FlowVersusPlaced)
- scenario: Leave flow checked and narrow the browser below 720px as the story suggests. The Container explicitly stays 720px wide inside a 720px-wide stage, so CSS grid gets the same width and keeps the same tracks.
- evidence: read
- severity: medium
- fix: src/react/stories/capabilities.css
- size: function
- cause: fixed flow viewport and stage width
- confidence: sure

## The desktop readout reports the last child as the top window regardless of layer
- where: src/react/stories/ExoticDesktop.stories.tsx:182 (Readout)
- scenario: Open GIMP multi-window and click an image window. The readout names the image as Top window, but the two utility windows still have higher layout z values. In the minimized-icon presets the last child can also be an icon rather than a window.
- evidence: read
- severity: medium
- size: function
- cause: child order used in place of rendered stacking order
- confidence: sure

## Photoshop dock tabs cannot reliably be torn out by touch
- where: src/react/stories/ExoticDesktop.stories.tsx:70 (Tab)
- scenario: On a touch device, drag a docked Photoshop tab vertically toward the workspace. The tab uses useDragHandle directly and leaves the default touch action, so a browser can claim the pan and cancel the pointer sequence before the tab tears. The shipped DragHandle sets touch-action to none for this gesture.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-desktop.css
- size: line
- cause: missing touch-action on a custom drag handle
- confidence: sure

## Inactive Photoshop tabs cannot be selected from the keyboard
- where: src/react/stories/ExoticDesktop.stories.tsx:76 (Tab)
- scenario: Tab to Layers in the Photoshop group and press Right Arrow to reach Channels. Nothing moves focus because the tabs have no arrow-key handler, and Tab skips Channels and Paths because both have tabIndex -1. The group has no close buttons or other keyboard controls for reaching those tabs.
- evidence: read
- severity: medium
- size: function
- cause: roving tabindex without keyboard navigation
- confidence: sure

## The strip zoom menu offers panes the layout cannot zoom
- where: src/react/stories/ExoticStrip.stories.tsx:79 (Zoom)
- scenario: In the Visual Studio Code sidebar preset, hide Explorer with the seam and then select Explorer in Zoomed. The menu reports Explorer as zoomed, but the hidden pane is omitted from layout input, so the visible panes remain unzoomed.
- evidence: read
- severity: low
- size: function
- cause: zoom candidates include hidden children
- confidence: sure

## Golden Layout's tab strip leaves part of its reserved header inactive
- where: src/react/stories/ExoticTrees.stories.tsx:54 (chrome.group)
- scenario: Open the Golden Layout IDE and click the bottom few pixels of the 24px band reserved for a tab. The story draws 20px buttons and a 20px strip, leaving a gap before the pane that does not activate the tab.
- evidence: read
- severity: low
- fix: src/react/stories/exotic-trees.css
- size: function
- cause: tab geometry hardcoded separately from the stack header
- confidence: sure

## Toggling flow drops keyboard focus from the checkbox
- where: src/react/stories/FlowMode.stories.tsx:82 (FlowVersusPlaced)
- scenario: Focus the flow checkbox and press Space. The provider key changes, replacing the checkbox along with the demo, so focus drops and a second Space no longer toggles it. The layout can remount while the controller stays focused.
- evidence: read
- severity: low
- size: function
- cause: mode toggle inside the keyed subtree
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
