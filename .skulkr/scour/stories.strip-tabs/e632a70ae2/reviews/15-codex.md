## The iPhone layout map places icons in the group header
- where: src/react/stories/StrategyMap.tsx:79 (mapTree)
- scenario: Open the iPhone home-screen preset in Exotic / Grid and compare Properties with the live Home Screen and Dock groups. Their live grids start below their title bars, but the map lays both grids out from the top of the outer group box at its full height. The map's first row starts inside the title region instead of showing the grid body at its rendered position.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticGrid.stories.tsx, src/react/stories/presetCode.tsx
- size: design
- cause: only the Windows 10 groups supply content insets
- confidence: sure

## The map shows portions of fitted desktop windows that the live frame clips
- where: src/react/stories/StrategyMap.tsx:89 (mapTree)
- scenario: In the Windows XP 200-window cascade preset, drag a front window by its title bar so its body hangs below the display. The live desktop uses a width-fitted Container whose frame clips to the display. Properties draws the entire moved window and grows the SVG past the display edge, since this preset has no explicit overflowMode of clip. The map should depict the same visible portion as the fitted frame.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx, src/react/stories/presetCode.tsx
- size: design
- cause: strategy options stand in for clipping applied by the host
- confidence: sure

## One Justify row selection publishes several incomplete row configurations
- where: src/react/stories/Strip.stories.tsx:247 (setJustifyRow)
- scenario: Select full from the initial capped Justify row. setHints commits removal of Inbox's cap before Inbox's size is set and while Docs and Music still have their caps. The host's store event handlers can already read that mixed row. The remaining cap and placement changes commit individually too. A single row selection should publish the complete configuration in one store transaction.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: function
- cause: independent setter transactions inside the row update
- confidence: sure

## The side-by-side focus comparison overflows ordinary narrow viewports
- where: src/react/stories/SuccessorPolicy.stories.tsx:149 (SendingFocusHome)
- scenario: Open Sending Focus Home in a 768px viewport. Two 460px containers plus frame padding and the inter-board gap stay in a non-wrapping row, so the custom board's right-hand controls extend off-screen. The comparison should keep both boards reachable within the available width by wrapping or adapting the frames.
- evidence: read
- severity: low
- fix: src/react/stories/policies.css
- size: function
- cause: fixed-width boards in a non-wrapping flex row
- confidence: sure

## Changing the fallback policy resets the tabs the user is experimenting with
- where: src/react/stories/TabStack.stories.tsx:342 (ShowAndFallback)
- scenario: Drop Notes into Docs, then change the fallback control from next to prev. The story creates a new store and remounts the provider, returning Notes to the outer row and selecting LICENSE. Any previously hidden or closed tabs return too. Changing the policy on the mounted stack should preserve the tabs, their order, and the active selection so the next close or hide exercises the new policy on that setup.
- evidence: read
- severity: medium
- fix: src/react/stories/TabStack.stories.tsx
- size: function
- cause: store lifetime is keyed to the policy argument
- confidence: sure

## The Showing readout disagrees with the tab strip during a drop preview
- where: src/react/stories/TabStack.stories.tsx:281 (ActiveReadout)
- scenario: On Show and fallback, drag Notes over Docs and hold before releasing. The in-scope strip selects the incoming Notes tab and the preview withholds LICENSE. The readout outside the stack scope still says Showing: license because its useStack call projects the committed layout. The Showing value should follow the displayed tab, while config activeId can continue to describe the committed option.
- evidence: read
- severity: low
- fix: src/react/stories/TabStack.stories.tsx
- size: function
- cause: readout resolves selection outside the preview scope
- confidence: sure

## Changing tab geometry clears added panes but retains their numbering
- where: src/react/stories/TabStack.stories.tsx:518 (TabsAndSide)
- scenario: Add a pane to the default stacked/top story, then change side to left. The three seed panes return and Extra 1 disappears because the store is rebuilt. The next Add a pane creates Extra 2 in the fresh stack because the counter is outside the keyed provider. Pane state and the counter should have the same lifetime.
- evidence: read
- severity: low
- fix: src/react/stories/TabStack.stories.tsx
- size: function
- cause: the counter outlives its store
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 6 findings, files read: 4 -->
