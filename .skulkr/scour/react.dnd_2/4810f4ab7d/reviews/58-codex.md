## External tabs stay on the previous selection after a headless layout redraw
- where: src/react/dnd/useStack.ts:82 (useStack)
- scenario: A canvas renderer uses `runStrategyForContainer` for a stack and a memoized React sibling uses `useStack` to render its tab strip. The hook initially reads the headless viewport and strategy through focusLayoutInputs. Resize the canvas and draw again with a stack strategy that selects a different tab at the narrower viewport. The new headless layout is published to layout watchers without changing any store records or attaching a host. The hook's host snapshot stays undefined, so the tab strip still selects the old tab while the canvas shows the new one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscribes to attached hosts while also reading headless layout inputs
- confidence: sure

## Reorder handles created in a lazily attached shadow root lack touch policy
- where: src/react/dnd/useReorderSources.ts:479 (bindHandlePolicy)
- scenario: Place an already-defined custom element inside a `reorder: 'handle'` pane. The element attaches an open shadow root and renders its marked button during its first asynchronous update, after the pane ref binds. There is no definition to wait for, and the observer on the source cannot see the attachment or the button inserted into the new tree. The button has no touch-action claim until a separate watched mutation happens, so an immediate touch swipe scrolls and cancels the pointer before the drag can start.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: handle discovery stops at shadow roots present at the last scan
- confidence: sure

## An inline flow pane loses its horizontal seam when its wrapper uses display contents
- where: src/react/dnd/useDropIntentTarget.ts:385 (useDropIntentTarget)
- scenario: A flow Zone in normal block flow has one existing pane whose wrapper uses `display: contents` around an inline label. Drag a pane in from another zone and aim to the left or right of the label at the same height. The hook gets the label's screen box through paneBox, then tests the boxless wrapper's own display to decide whether the lone pane is inline. It picks the vertical axis, so both horizontal positions request the same seam. The same label wrapped in an inline box gives distinct before and after seams.
- evidence: read
- severity: low
- fix: src/react/dnd/flowSeams.ts
- size: function
- cause: axis inference uses the boxless wrapper's display instead of the rendered box
- confidence: sure

## A reorder grip inside a pane's native modal cannot start a drag
- where: src/react/dnd/useReorderSources.ts:653 (useReorderSources)
- scenario: A reorderable pane contains a native dialog opened with `showModal()`, and the dialog contains the pane's marked reorder handle. The pointer path reaches the wrapper and passes reorderGrip. The hook starts tracking with the wrapper as the grip, however, so the modal guard sees the dialog over an element outside it and refuses the drag at the travel threshold. The pressed handle is inside the modal and eligible for interaction.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: function
- cause: modal ownership is checked against the wrapper instead of the marked handle
- confidence: sure

## Files read

src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts
src/react/dnd/useStoreDragController.ts
src/react/dnd/watchDragLocks.ts

<!-- done: 4 findings, files read: 7 -->
