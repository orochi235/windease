## A boxless reorder source can keep its forced inline box after a child upgrades
- where: src/react/dnd/useReorderSources.ts:345 (bindGripDisplay)
- scenario: Use a reorder wrapper with `display: contents` and a label plus a lazy custom element that initially has `display: contents` and no rendered children. The wrapper is classified as text-only and forced to inline-block. When the custom element upgrades and attaches a shadow root containing a box, the wrapper keeps grouping the label and the box into a single layout item until an unrelated refresh. It should return to display: contents and claim touch on the rendered elements.
- evidence: read
- severity: low
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: probing a text-only grip skips upgrade subscriptions for descendants
- confidence: sure

## A wrapped inline pane can receive a structural drop in the blank space beside its text
- where: src/react/dnd/useDropIntentTarget.ts:584 (drawnBox)
- scenario: In a flow container, render an inline pane with long text that wraps to a short last line, and enable stack or split drops. Hover in the empty area to the right of that last line, inside the bounding box of all the lines. The hook treats the pane as under the cursor and can offer a stack or split there. It should offer insertion in the empty area.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: one inline element is measured as one bounding box regardless of its client rects
- confidence: sure

## Reorder touch grips can keep the wrong touch policy until a throttled store publishes
- where: src/react/dnd/useReorderSources.ts:524 (useReorderSources)
- scenario: Render a phone list through `<Container chrome={chrome}>` with `reorder: true` and a store with `notifyMs`. Lock a pane with `lock.move` or the list with `lock.dragOut`, then swipe the row before publication. The press handler sees the new lock and refuses the drag, but the row still has `touch-action: none` and blocks scrolling. On unlock the stale touch policy can instead let the browser cancel a newly permitted drag. The explicit DragHandle already updates touch availability from the committed lock event during the same publication delay.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: design
- cause: touch styling reads truth during render but has no immediate lock subscription
- confidence: sure

## A boxless flow pane with inline content is treated as a block when it is alone
- where: src/react/dnd/useDropIntentTarget.ts:1559 (useDropIntentTarget)
- scenario: A normal horizontal-writing flow Zone has one `display: contents` pane whose rendered content is an inline span. With no declared axis, hovering to the right of the text but above its vertical midpoint gives a before seam, because the hook chooses the vertical block axis. A pane rendered as the same span without the boxless shell gives the after seam on that same inline line. The boxless form should infer the axis from what it renders.
- evidence: read
- severity: low
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: lone-pane axis inference reads the boxless shell's display instead of its rendered content
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts

<!-- done: 4 findings, files read: 6 -->
