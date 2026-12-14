## Presses inside a React portal can drag the handle that owns the portal
- where: src/react/dnd/useDragHandle.ts:94 (useDragHandle)
- scenario: A draggable panel renders a portaled popover or dialog as a React descendant of its handle. Press and move inside the dialog, such as when selecting text. React bubbles the pointerdown through the handle, whose nested-grip test only rejects grips contained in its DOM subtree. The panel starts dragging even though the press was outside its handle, and the drag clears the text selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: synthetic bubbling crosses the DOM grip boundary
- confidence: sure

## Hold-to-drag cannot reliably take over touch scrolling in an iframe portal
- where: src/react/dnd/pointerDrag.ts:216 (trackPress)
- scenario: Render a hold-enabled DragHandle through a React portal into a same-origin iframe with scrollable content. Hold until the drag arms, then swipe. Pointer listeners and touch identification use the iframe window, but retainTouchMoveGuard binds its non-passive touchmove listener to the library's global window. The iframe touchmove never reaches it, so scrolling can take over and cancel the armed drag.
- evidence: read
- severity: medium
- fix: src/dnd/touchHold-dom.ts, src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: design
- cause: touch guard uses a different window from pointer tracking
- confidence: sure

## Wrapped flow drops in row gutters can jump back to the first row
- where: src/react/dnd/useDropIntentTarget.ts:94 (flowDropIntent)
- scenario: A horizontal wrapping flex zone draws three 100 px cards per row with a vertical gap. Drag over the left edge of row three, then move the cursor a few pixels up into the gutter between rows two and three. With no child spanning that y coordinate, the fallback scans the x midpoints of every row from the start and resolves before the first card in row one. A drop in that gutter should resolve to an adjacent row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-list midpoint fallback ignores the cross axis
- confidence: sure

## The documented custom drop resolver loses stacking depth
- where: src/react/dnd/useDropIntentTarget.ts:172 (useDropIntentTarget)
- scenario: Use the README's custom dropIntent example, which enables splitting inside resolveDropIntent without setting splitOnDrop on Container. In a desktop with overlapping panes, an earlier pane raised above a later pane through layer: 'top' can be visibly on top, but the callback receives both rects at z=0. resolveDropIntent breaks the tie in favor of the later pane, so the split targets the obscured pane. Turning on the built-in split flag changes which pane the same custom callback hits.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: depth measurement gated on built-in intent flags
- confidence: sure

## Changing a fitted container's scale during a preview leaves stale hit bands
- where: src/react/dnd/useDropIntentTarget.ts:176 (useDropIntentTarget)
- scenario: Hover a fitted strip to open a layout split preview, then resize its frame so the fit scale changes. Move to a pane's visible edge or release there. While data-split-preview is set, the resolver keeps the old screen-space dimensions and applies only a translation to the old positions, so it still uses the pre-resize midpoints and split bands. The preview and drop should resolve against the original pane geometry at the current scale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached screen-space geometry supports translation only
- confidence: sure

## Layout split shading can disappear beneath a raised pane
- where: src/react/dnd/useDropPreview.ts:126 (splitPreviewStyle)
- scenario: Split a pane in a desktop container using the default layout preview, with a lower-z window extending under the prospective source half. The layout carries the onto pane's depth into the prospective placements, but the shade for the source half gets no z-index. The lower window paints over the shade even though it would sit below the new split group. Element mode already puts the shade at the onto pane's depth.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layout preview drops placement z-index
- confidence: sure

## A stable drop ref can leave the controller attached to a detached element
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: A parent calls useDropTarget with an object ref and passes that ref to a child. The child switches its own state to replace a div with a section while the parent stays mounted and does not render. React updates ref.current, but the registration effect belongs to the parent and never runs. The controller still measures the detached div, so drops over the replacement fail until a parent render.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: registration only observes commits of its hook owner
- confidence: sure

## Changing a lower drop registration's options can displace a mounted override
- where: src/react/dnd/useDropIntentTarget.ts:243 (useDropIntentTarget)
- scenario: Mount a Container with an acceptPolicy, then mount a separate useDropTarget override for the same ID and element that rejects a panel. Toggle the Container's splitOnDrop prop while leaving the override mounted. The Container unregisters and registers at the top of the layer stack, so its policy replaces the mounted override and the panel can land. The Container's split flag should change without promoting its policy over the host's override.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropTarget.ts, src/dnd/DragController.ts, src/dnd/DragEngine/engine.ts
- size: design
- cause: option changes replace ordered registration identity
- confidence: sure

## Whole-pane reorder disables the nested grip's touch-scroll policy
- where: src/react/dnd/useReorderSources.ts:170 (useReorderSources)
- scenario: Set reorder: true on a parent's children and place a nested DragHandle with touchScroll={true} or a nested reorder source with touchScroll: 'hold' inside a scrollable page. The nested handlers leave early touches to the browser, but the whole-pane ancestor applies touch-action: none, so the browser cannot pan the page from the nested grip. It cannot swipe before a hold either.
- evidence: read
- severity: medium
- fix: src/react/styles.css, src/react/dnd/pointerDrag.ts
- size: design
- cause: ancestor touch-action suppresses nested grip scrolling
- confidence: sure

## A stationary drag ghost keeps an old title after the store publishes a rename
- where: src/react/dnd/DragProvider.tsx:135 (DragOverlayPortal)
- scenario: Stop moving the pointer during a drag and rename the panel through store.setMeta, for example when a document finishes loading. The default ghost still shows its old title because the portal reads store.getNode without subscribing to the node. The title updates only when some other render reaches the portal, such as the next pointer sample.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlay node read lacks a store subscription
- confidence: sure

## Unlocking a parent can leave its explicit handles inert
- where: src/react/dnd/useDragHandle.ts:113 (useDragHandle)
- scenario: Use the documented manual drag setup with a handle on a panel whose parent starts with lock.dragOut. Call store.setLock on the parent to clear that lock while leaving the panel mounted. The handle subscribed only to the panel's record and keeps its previously rendered no-op pointer handler, so it cannot even ask the controller to start until an unrelated render refreshes it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: parent lock read lacks a parent subscription
- confidence: sure

## An incoming tab preview reports the outgoing tab as active
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: Drag a panel from a different container into a stack with no explicit activeId and use the supported custom dropIntent to insert it at index zero. The preview inserts the incoming panel into the layout items, so the stack strategy gives it the only body placement. useStack searches placements only for existing tabs, misses the incoming ID, and reports the old first tab as active even though the body preview has switched.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview selection is restricted to committed children
- confidence: sure

## A drag ghost from an iframe portal is drawn in the outer document
- where: src/react/dnd/DragProvider.tsx:145 (DragOverlayPortal)
- scenario: Render the provider and its handles into a same-origin iframe through a React portal and drag inside it. Pointer coordinates are relative to the iframe viewport, but the ghost is portaled into the global document body and uses those coordinates there. If the iframe is offset from the outer viewport's origin, the ghost appears away from the cursor and can show up outside the iframe.
- evidence: read
- severity: medium
- fix: src/react/dnd/pointerDrag.ts, src/dnd/DragController.ts
- size: design
- cause: overlay uses the global document for window-relative coordinates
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

<!-- done: 13 findings, files read: 12 -->
