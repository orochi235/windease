## A text-only reorder grip loses touch dragging when its optional icon is hidden
- where: src/react/dnd/useReorderSources.ts:150 (hasOnlyGripText)
- scenario: Style a reorder handle as `display: contents` and render a text label beside an icon with `hidden` or `display: none`. The README promises an inline-block touch target for text-only content, but the hidden icon still counts as an element. The grip stays boxless and the label has no box carrying `touch-action: none`, so swiping the visible label scrolls instead of starting a drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the text-only test counts elements that draw no box
- confidence: sure

## A left-aligned spanning item in an RTL grid contributes seams to the wrong tracks
- where: src/react/dnd/useDropIntentTarget.ts:680 (gridArea)
- scenario: In a CSS flow grid with three 100px columns, `direction: rtl`, and a narrow first item styled with `grid-column: auto / span 2; justify-self: left`, the item occupies the two rightmost columns. Its painted box starts at x=100. The span-inference code treats `left` as logical start, which is the right edge in RTL. For a 30px-wide box, it scores the two leftmost columns as a better fit, so the rightmost column loses the item's insertion seam and the leftmost column gains it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical grid item alignment falls back to logical start
- confidence: sure

## A placed overlay can split the lower pane at an overlap
- where: src/react/dnd/useDropIntentTarget.ts:1524 (useDropIntentTarget)
- scenario: Draw overlapping panes in a placed Container overlay, mark them with `data-node`, and paint one above its sibling with CSS z-index. With no live preview or settle animation running, drop in their overlapping split band. The resolver has a base layout, so it skips the browser paint hit-test and chooses by strategy depth and list order. When the overlay paints those panes in a different order, the split targets the lower pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: base geometry disables paint-order resolution even when the drawn panes coincide with it
- confidence: likely

## A visible pane marked aria-hidden disappears from drop geometry
- where: src/react/dnd/useDropIntentTarget.ts:462 (drawnNodes)
- scenario: Draw a visible pane in a custom overlay with `data-node` and `aria-hidden="true"` because an accessible equivalent is exposed elsewhere. Drag over the pane to stack or split it. The resolver drops the pane from both the measured children and the base-layout candidates, even though it is painted and visible in the store. The cursor resolves against another pane or an insertion seam.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: accessibility hiding is used as visual hiding
- confidence: sure

## An external tab strip drops the host's drag context when projecting the selected tab
- where: src/react/dnd/useStack.ts:116 (useStack)
- scenario: Register a stack strategy that selects the first child whose `LayoutItem.collapse` allows it to open. Use the documented `collapse({ dragTo: 240 })` policy for an empty child and drag an acceptable pane. The host sees the empty child open and selects it. An external `useStack` strip reruns the strategy with the host's other inputs but passes `drag: undefined`, so it can mark a different tab selected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the external layout projection discards the host's drag input
- confidence: sure

## A wrapped inline pane can catch a split or stack in empty space
- where: src/react/dnd/useDropIntentTarget.ts:1388 (useDropIntentTarget)
- scenario: In a CSS flow container, mark a wrapping inline pane with `data-node` and enable stacking. Its first line fills the width and its final line is short. Hover in the center of the union rectangle but beyond the end of the short line. The resolver treats the pane's bounding rectangle as solid and can return a stack onto it even though no fragment is under the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: painted pieces are tracked by node count instead of by fragment count
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 6 findings, files read: 6 -->
