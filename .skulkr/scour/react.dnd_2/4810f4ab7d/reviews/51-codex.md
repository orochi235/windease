## An outer display-contents grip can remove a nested grip's touch claim
- where: src/react/dnd/useReorderSources.ts:305 (bindGripDisplay)
- scenario: Nest marked display-contents grips around an ordinary inline span inside a reorder wrapper with reorder: 'handle'. Both display bindings mark the span for inline-block display. Remove the marker from the outer grip while leaving the span and inner grip mounted. The outer cleanup removes the inline-block marker even though the inner grip still needs it. The touch-action declaration can no longer claim touches on the ordinary inline span.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared attribute with independent cleanup
- confidence: likely

## An external stack tab strip substitutes the initial state for an explicit null
- where: src/react/dnd/useStack.ts:125 (useStack)
- scenario: Register a custom stack strategy whose initialState selects the first tab and whose null state selects the second. Call store.setContainerState(stackId, null). The ContainerHost passes null to layout and shows the second tab. The external useStack hook runs layout with the initial state and highlights the first tab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nullish fallback differs from the host's undefined check
- confidence: sure

## A boxless CSS grid pane creates insertion anchors in tracks it skips
- where: src/react/dnd/useDropIntentTarget.ts:1594 (useDropIntentTarget)
- scenario: In a flow Zone with a two-column CSS grid, give pane A display: contents and put its two element children in column 1 of rows 1 and 3. Put pane B in column 2 of row 2. A's combined rectangle becomes one grid item and tracksCrossed includes row 2. A drop in column 1 of row 2 then uses A's midpoint as an insertion anchor in that row even though only B occupies it. Stack and split hit-testing already exclude the empty area between A's boxes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: grid track membership uses the union of disjoint boxes
- confidence: sure

## An inline style change on a sibling can leave a grip with obsolete display marks
- where: src/react/dnd/useReorderSources.ts:282 (gripDisplayWatch)
- scenario: Use a CSS selector such as .pane:has(.toolbar[style*="none"]) .grip to change a marked grip from block to display: contents when React hides a sibling toolbar with an inline style. The toolbar is neither a grip descendant nor a watched ancestor, so its style mutation is discarded. With no container-query ancestor to resize, the grip keeps its old marks and its inline children lack the touch-action boxes needed to start a touch drag.
- evidence: read
- severity: low
- fix:
- size: function
- cause: style mutation filter ignores selector dependencies on siblings
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 4 findings, files read: 6 -->
