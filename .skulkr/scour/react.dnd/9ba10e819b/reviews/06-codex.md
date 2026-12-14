## Unlocking the parent can leave a mounted drag handle inert

- where: src/react/dnd/useDragHandle.ts:113 (useDragHandle)
- scenario: Mount a custom grip while its parent has `lock.dragOut`, then clear that lock with `store.setLock`. With stable surrounding React props the grip subscribes only to its own node, whose record is unchanged. Pointer down still runs the no-op from the locked render even though a new drag is now permitted.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: parent lock sampled without subscribing
- confidence: sure

## An outer drag handle can start a drag from its portaled controls

- where: src/react/dnd/useDragHandle.ts:94 (useDragHandle)
- scenario: A grip contains a menu button whose open menu portals to the document body. Press and move on a menu entry. React bubbles the press through the grip, and the grip starts tracking because it only tests containment for a nested marked grip. A press outside the grip's DOM should leave the panel in place.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: line
- cause: missing event target containment check
- confidence: sure

## Hold-to-drag does not claim touch moves in a same-origin iframe

- where: src/react/dnd/pointerDrag.ts:216 (trackPress)
- scenario: Portal a hold-to-drag grip into a scrollable same-origin iframe. Pointer tracking uses the iframe window, but the touchmove guard listens on the outer window. After the hold starts the drag, moving the finger scrolls the iframe and can cancel the drag.
- evidence: read
- severity: low
- fix: src/dnd/touchHold-dom.ts, src/react/dnd/pointerDrag.ts, src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: design
- cause: touchmove guard tied to global window
- confidence: sure

## A horizontal gap between wrapped rows can send a drop into the first row

- where: src/react/dnd/useDropIntentTarget.ts:94 (flowDropIntent)
- scenario: Use a wrapping flex row with a CSS row gap and two rows of three same-sized panels. Drop from another container at the left edge of the gap between the rows. No child spans the cursor's vertical coordinate, so the fallback scans every child's x midpoint and inserts before the first panel instead of at the seam between rows.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: cross-axis position discarded between rows
- confidence: sure

## A custom drop resolver receives zero depth for overlapping panes

- where: src/react/dnd/useDropIntentTarget.ts:172 (useDropIntentTarget)
- scenario: On a desktop layout with overlapping windows, enable stacking through a custom `dropIntent` that calls `resolveDropIntent(rects, point, axis, { stack: true })`, leaving the built-in toggle off. A top-layer window drawn before a later window can visibly cover it, but both rects get depth zero and the resolver stacks onto the later window.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: line
- cause: custom resolver omitted from depth measurement condition
- confidence: sure

## Same-box scrolling offsets grid cell drops by the scroll distance

- where: src/react/dnd/useDropIntentTarget.ts:204 (useDropIntentTarget)
- scenario: Use a scrollable preset box with a grid that enables `drop.cell`. Scroll the box down by one row and drop over a visible empty cell. The relative point subtracts the box's screen origin but omits its own scroll offset, so the grid probes a row above the cursor and can choose the wrong cell or fall back to insertion.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: scroll offset omitted from content coordinates
- confidence: sure

## A throwing drop callback lets the release click activate controls

- where: src/react/dnd/pointerDrag.ts:181 (trackPress)
- scenario: Release an active drag over a button in a target whose custom intent throws on the release sample. The engine cancels and propagates the error, so the release listener exits before installing click suppression. The browser can still dispatch the click and run the button's action.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: line
- cause: click suppression follows a fallible drop
- confidence: sure

## A pending hold can start a drag after touch dragging is disabled

- where: src/react/dnd/useDragHandle.ts:82 (useDragHandle), src/react/dnd/useReorderSources.ts:114 (useReorderSources)
- scenario: Press a grip in `touchScroll: 'hold'` mode, then change its prop or parent config to `touchScroll: true` before the hold timer fires. The pending press retains its old timer and starts dragging even though the current setting leaves all touch gestures to scrolling.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: line
- cause: touch mode excluded from pending press cleanup dependencies
- confidence: sure

## A descendant ref replacement can leave the drop target bound to a detached element

- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: Pass an object ref to `useDropTarget` and forward it to a child that switches its host element from a div to a section using its own React state. Only that child renders, so the registration effect never sees the new element. The old detached box stays registered and drops over the new section miss.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts
- size: design
- cause: ref changes sampled only on hook owner commits
- confidence: sure

## A stack can mark an existing tab active while its preview places an incoming tab

- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Hover a tab from another container before the first child of a stack with no explicit `activeId`. The preview puts the incoming tab first and the strategy places it as the body. The active lookup searches only the stack's existing tabs, misses the preview placement, and marks the old first tab active.
- evidence: read
- severity: medium
- fix: src/react/dnd/useStack.ts
- size: function
- cause: placement lookup restricted to current membership
- confidence: sure

## The drag ghost uses iframe coordinates in the outer document

- where: src/react/dnd/DragProvider.tsx:143 (DragOverlayPortal)
- scenario: Portal a grip into a same-origin iframe positioned 300 pixels from the left of the page. The gesture reports an iframe-local cursor at x=50, but the default fixed-position ghost is portaled into the outer body and drawn at outer x=50. It should follow the pointer in the iframe.
- evidence: read
- severity: low
- fix: src/react/dnd/DragProvider.tsx, src/dnd/DragController.ts
- size: design
- cause: overlay and pointer use different documents
- confidence: sure

## Stopping pointermove propagation can prevent a grip from starting a drag

- where: src/react/dnd/pointerDrag.ts:195 (trackPress)
- scenario: Place a drag grip in an editor whose host stops bubbling pointer moves so a surrounding editor does not handle them. The grip's pointerdown reaches React, but moves never reach the bubbling window listener. The drag never crosses its threshold even when the pointer travels across the pane.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts
- size: line
- cause: move tracking relies on bubble propagation
- confidence: sure

## The layout-mode split shade can disappear under a lower window

- where: src/react/dnd/useDropPreview.ts:126 (splitPreviewStyle)
- scenario: With layout split previews enabled, hover a split on a raised desktop window overlapping another window. The simulated source placement inherits the split slot's depth, but the absolutely positioned shade uses auto depth. The window underneath can paint over the shaded half even though the split slot is above it.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropPreview.ts
- size: line
- cause: layout-mode shade omits placement depth
- confidence: sure

## Changing built-in target options can displace a mounted custom drop resolver

- where: src/react/dnd/useDropIntentTarget.ts:240 (useDropIntentTarget)
- scenario: Mount a custom `useDropTarget` resolver after a `Container` registers the same ID. While both remain mounted, toggle the container's `splitOnDrop`. The built-in registration is disposed and appended on top of the custom layer, so drops silently switch to the built-in resolver despite no change to the custom hook.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts, src/dnd/DragController.ts, src/dnd/DragEngine/targets.ts
- size: design
- cause: option changes reorder layered registrations
- confidence: sure

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts
src/react/dnd/useDropIntentTarget.ts
src/react/dnd/useDropPreview.ts
src/react/dnd/useDropTarget.ts
src/react/dnd/useReorderSources.ts
src/react/dnd/useStack.ts

<!-- done: 14 findings, files read: 12 -->
