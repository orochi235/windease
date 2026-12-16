## Chrome's tab panel is skipped by keyboard navigation
- where: src/react/stories/ExoticDesktop.stories.tsx:216 (chrome.tab)
- scenario: In Chrome with 150 tabs, focus the selected tab and press Tab. The displayed page is a plain div with no focusable content, so Tab leaves the stack for later story controls. The page also has no tabpanel role or association with its tab, so assistive technology cannot identify it as the selected tab's panel.
- evidence: read
- severity: low
- size: function
- cause: missing tabpanel semantics and focus stop
- confidence: sure

## Clicking Close can discard keyboard focus in the Chrome tab strip
- where: src/react/stories/ExoticDesktop.stories.tsx:169 (TabStrip)
- scenario: In Safari, keyboard-focus the Chrome preset's initial tab 150 and click its close button. The pointer click leaves focus on the tab label, so the handler's check against the close button fails. Closing removes that label and focus falls back to the document instead of moving to tab 149.
- evidence: read
- severity: low
- size: line
- cause: close handler only checks focus on the close button
- confidence: likely

## An icon removed from the full Pixel page cannot be returned to its vacant cell
- where: src/react/stories/ExoticGrid.stories.tsx:86 (GroupFrame)
- scenario: In Android full by count, drag Phone to the widget picker. Its first home-screen cell stays empty. Drag Phone back onto that cell. The grid proposes a cell drop, but GroupFrame has installed an order controller on the page, so the drag engine refuses a cross-parent cell drop. The vacancy should accept the returning 1×1 icon while occupied slots still support reorder.
- evidence: read
- severity: medium
- fix: src/nuts/grid-scenarios/presets/pixel.ts, src/dnd/DragEngine/accept/intent.ts, src/dnd/DragEngine/commit/drop.ts
- size: design
- cause: fixed-slot reorder uses a controller that blocks incoming cell drops
- confidence: sure

## Google Keep's reordered notes cannot be reset from the pack story
- where: src/react/stories/ExoticPack.stories.tsx:106 (Scenarios)
- scenario: Pick Google Keep and drag a note to another slot. The new order persists in the live store. The shared preset picker omits Reset, so selecting the already-selected preset cannot restore the initial order. Selecting another preset and returning currently rebuilds it.
- evidence: read
- severity: low
- size: function
- cause: the interactive pack story drops the preset reset callback and run key
- confidence: sure

## Stacked i3 tabs can be clipped even when the strategy allocates room for them
- where: src/react/stories/ExoticTrees.stories.tsx:76 (TabStrip)
- scenario: Narrow the Sway Workspace and drag panes into the stacked IRC group until the group's available height is less than 20px per tab. The stack strategy divides its available band among all tabs, but the strip still renders each button at 20px without shrink or scrolling. Trailing tabs can disappear behind the stack's overflow clip, including the tab just moved in.
- evidence: read
- severity: medium
- fix: src/react/stories/exotic-trees.css
- size: function
- cause: tab chrome ignores the stack's clamped tab geometry
- confidence: sure

## Keyboard focus skips the selected panel in the tree story's tab stacks
- where: src/react/stories/ExoticTrees.stories.tsx:50 (TreeTab)
- scenario: Select Preview with the arrow keys in Golden Layout, then press Tab. Its title and body are static markup and have no focusable tabpanel linked to Preview, so focus moves to another control without entering the selected panel. Screen readers also lack the association between the selected tab and its contents.
- evidence: read
- severity: low
- size: function
- cause: tabs are rendered without associated tabpanels
- confidence: sure

## Adding a pane counts the floating reference as a tiled pane
- where: src/react/stories/Floating.stories.tsx:135 (addPane)
- scenario: Open Snap Fill with the layer argument enabled as in Top Layer. The tiled panes start at Pane 1 through Pane 4, but the first Add a pane adds Pane 6. The reference contributes to the count even though it is floating and has its own ID.
- evidence: read
- severity: low
- size: line
- cause: pane ID allocator counts every child except the legend
- confidence: sure

## Files read

src/react/stories/ExoticDesktop.stories.tsx
src/react/stories/ExoticGrid.stories.tsx
src/react/stories/ExoticPack.stories.tsx
src/react/stories/ExoticStrip.stories.tsx
src/react/stories/ExoticTrees.stories.tsx
src/react/stories/Floating.stories.tsx
src/react/stories/FlowMode.stories.tsx

<!-- done: 7 findings, files read: 7 -->
