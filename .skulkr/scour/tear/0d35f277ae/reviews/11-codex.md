## Slot replacement discards placement-only float hook results
- where: src/tear/wrap.ts:108 (placeFloatSlot)
- scenario: Mount a custom floating strategy whose place hook writes a placement token containing the child ID, whose layout uses that token to locate the child, and which needs no release because it stores no container state. Float a pane and stack another pane onto it. The hook computes the wrapper's new token, but the wrapper keeps the original pane's token and loses its floating slot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the state-only fallback also applies to hooks with explicit placement keys
- confidence: sure

## Wrapping an unsized float can shrink its slot to an unused fixed size
- where: src/tear/wrap.ts:153 (prepareFloatSlot)
- scenario: Give a tab a 300×200 preferred size and a 180×120 fixed placement size. Float it into floatingStrategy without an explicit tear size or a natural measurement. The layout draws it at 300×200 because floating uses the fixed size as a fallback. Stack another pane onto it. The wrapper gets a preferred size of 180×120 and draws at that size, although it is taking over the 300×200 slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wrapper sizing applies itemSize precedence to every float strategy
- confidence: sure

## Docking a zoomed window from a warped desktop leaves the zoom size behind
- where: src/tear/metadata.ts:37 (dockPlacementFor)
- scenario: Float a tab into warp(desktopStrategy(), [tilt()]), zoom it with the desktop control, then dock it with the warped strategy as from. Docking clears x and y but leaves zoomRecord and the maximized placement.size on the tab. A plain desktop restores the pre-zoom size on the same sequence. An unsized refloat also skips zoom cleanup with the warped source.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/tear/float.ts
- size: function
- cause: desktop detection checks the outer strategy marker without following wrappers
- confidence: sure

## A destination strategy replacement during departure receives the old float state
- where: src/tear/float.ts:117 (floatNode)
- scenario: Tear a pane from an auto-unsplitting two-tab group into its floating grandparent. When the remaining tab is promoted, the grandparent's land hook switches the grandparent to a different strategy. The outer float then invokes the old strategy's place hook and writes its placement and state into the new installation. The installation check only suppresses the final cache update. The float should refuse the invalidated destination without leaving the move or either strategy's writes behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: installation validity is checked after placement and state writes
- confidence: sure

## Floating into a pointer-warped layout misses the requested corner
- where: src/tear/float.ts:206 (evaluateFloatPlacement)
- scenario: Mount warp(desktopStrategy(), [swell({ lift: 40 })]) with a viewport and set the host pointer to (100, 100). Float a 100×80 tab at that point. The placement hook receives no pointer, so the swell inverse acts as identity. The drawn layout does use the pointer and lifts the nearby tab above y=100. The requested corner and the drawn corner should agree while the pointer stays there.
- evidence: read
- severity: medium
- fix: src/layout-types.ts, src/layout/warp/compose.ts
- size: design
- cause: the float hook input drops the destination layout pointer
- confidence: sure

## Overlapping drags share one source measurement reader
- where: src/tear/hosts.ts:79 (preferDragMeasurements)
- scenario: Render the same store in two DragProviders with different content measurements for the same source container. Start a touch drag on a pane in the first view, then a second touch drag on a sibling in the other view. The second registration overwrites the first. The first drag's measurement requests for its source parent now read the second view. Ending the second drag deletes the preferred reader entirely while the first drag is still active.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: preferred measurements are keyed only by store and matched only by parent
- confidence: sure

## Files read

src/tear/departure.ts
src/tear/dock.ts
src/tear/float.ts
src/tear/hosts.ts
src/tear/metadata.ts
src/tear/types.ts
src/tear/wrap.ts
<!-- done: 6 findings, files read: 7 -->
