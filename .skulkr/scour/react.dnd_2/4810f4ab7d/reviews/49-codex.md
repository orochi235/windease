## A wrapped inline pane can receive a stack in the empty part of its bounding rectangle
- where: src/react/dnd/useDropIntentTarget.ts:581 (drawnBox)
- scenario: In a CSS-flow container with stackOnDrop, a pane rendered as a wrapping inline element can have a long first line and a short last line. A cursor beside the short line but inside the middle band of the union is treated as hitting the pane. Element nodes contribute one bounding rectangle, while only bare text nodes contribute individual line fragments. This should resolve to an insertion seam when no pane paints there.
- evidence: read
- severity: medium
- size: function
- cause: element fragments replaced by a single bounding rectangle
- confidence: sure

## A CSS grid gap combining percentages and pixels loses the row hit-test
- where: src/react/dnd/useDropIntentTarget.ts:948 (cssGridTracks)
- scenario: A two-column flow grid has two 100px rows, row-gap: calc(10px + 5%), and small cards centered in their cells. A point near the start of the columns and the bottom of the first row is still in the first row. The mixed gap comes back as calc(), so cssGridTracks falls back to the cards' short painted bounds. The point misses the first inferred track and resolves before the first card of the second row instead of before the first card of the first row.
- evidence: read
- severity: medium
- size: function
- cause: mixed length-percentage gap rejected
- confidence: sure

## Custom split intents are reinterpreted in screen axes
- where: src/react/dnd/useDropIntentTarget.ts:1858 (useDropIntentTarget)
- scenario: A quarter-turned container's dropIntent callback returns a split with axis: 'x' and edge: 'start' to create an x-axis strip in layout space, as specified by DropIntent. The hook treats this as a screen-axis result and returns a y-axis split. Reflections likewise reverse a directly requested edge. The built-in hit-test needs screen-to-layout normalization, while a callback's authored split already describes the group to create.
- evidence: read
- severity: medium
- size: function
- cause: built-in and authored splits normalized at the same boundary
- confidence: likely

## A text grip can retain its generated box after a child custom element becomes visible
- where: src/react/dnd/useReorderSources.ts:345 (bindGripDisplay)
- scenario: A display: contents grip has bare text and an undefined custom-element child hidden by a CSS fallback such as :not(:defined). The text-only branch gives the grip an inline-block box and skips addContent. hasOnlyGripText records the child for DOM observation but never subscribes to its upgrade. If the child becomes visible on definition without a light-DOM mutation, the generated box persists and groups the text and the newly visible element into one layout item until another refresh.
- evidence: read
- severity: low
- size: function
- cause: text-only traversal skips custom-element upgrade subscriptions
- confidence: sure

## A custom target's accept policy can disappear on keyboard reparenting
- where: src/react/dnd/useDropTarget.ts:111 (useDropTarget)
- scenario: Put FocusProvider around a DragProvider and layer useDropTarget(zoneId, ref, { acceptPolicy: () => false }) over a container that otherwise accepts arrivals. The pointer path sees the rejecting registration. Shift+Arrow can still move a pane into that zone because FocusProvider has no ancestor drag controller and falls back to the store's container controls. useDropTarget registers only with the controller, so its policy is absent from that fallback.
- evidence: read
- severity: medium
- size: design
- cause: custom target policy registered only on pointer controller
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 5 findings, files read: 6 -->
