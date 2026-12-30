## Wrapped inline panes can claim a stack or split in blank space
- where: src/react/dnd/useDropIntentTarget.ts:564 (drawnBox)
- scenario: A flow pane styled display:inline wraps onto a short second line. A pointer to the right of that line can be inside the pane's bounding rectangle while missing every line fragment. The hook gives ordinary element panes only a bounding box, so the blank point can resolve to stacking onto or splitting that pane instead of insertion. The per-fragment test used for bare text never runs for the inline element.
- evidence: read
- severity: medium
- size: function
- cause: inline element fragments collapsed into an unmasked bounding box
- confidence: sure

## One boxless inline pane gives a flow drop the block axis
- where: src/react/dnd/useDropIntentTarget.ts:1559 (useDropIntentTarget)
- scenario: A horizontal flow Zone has one drawn pane whose display:contents shell exposes an inline-block child. Drag another pane to the left and right halves at the same height. The shell's computed display is contents, so both points are resolved on y and can return the same insertion seam; the rendered inline item calls for before and after on x.
- evidence: read
- severity: medium
- size: function
- cause: inline-axis inference reads the boxless shell instead of its rendered items
- confidence: sure

## An absolutely positioned grid pane can become an insertion anchor
- where: src/react/dnd/useDropIntentTarget.ts:1594 (useDropIntentTarget)
- scenario: In a two-column CSS grid with child order A, overlay, B, the absolutely positioned overlay sits over B's column. Its midpoint is slightly to the right of B's midpoint. With stack and split disabled, drop just before the overlay's midpoint but after B's. The overlay contributes an insertion seam, which can put the newcomer before the overlay and B instead of after B. The flex path excludes the same out-of-flow pane from insertion tracks.
- evidence: read
- severity: medium
- size: function
- cause: the CSS grid path uses painted panes as layout items without checking positioning
- confidence: sure

## Binding a shadow grip changes the consumer's structural selectors
- where: src/react/dnd/useReorderSources.ts:111 (retainGripStyles)
- scenario: An open shadow root ends in a grip button styled with button:last-child, for example to remove its margin or border. Mounting a reorder source that claims it appends a style element after the button. The consumer's selector stops matching while the grip is bound and matches again on teardown, changing the UI when the reorder option or its lock changes.
- evidence: read
- severity: medium
- size: function
- cause: the private stylesheet is inserted as a sibling of consumer content
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 4 findings, files read: 6 -->
