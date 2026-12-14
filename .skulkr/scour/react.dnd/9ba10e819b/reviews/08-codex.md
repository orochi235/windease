## A drag handle keeps refusing presses after its parent is unlocked
- where: src/react/dnd/useDragHandle.ts:113 (useDragHandle)
- scenario: A mounted handle renders with its parent's dragOut lock set. The app clears just that lock. The hook subscribes to the source node record, which is unchanged by the parent lock update, so without an unrelated render the handle keeps its no-op pointerdown and the unlocked node cannot be dragged.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent lock read without a parent subscription
- confidence: sure

## The overlay keeps an old title while a stationary drag is active
- where: src/react/dnd/DragProvider.tsx:135 (DragOverlayPortal)
- scenario: Rename a panel with store.setMeta while holding it stationary over a target. The portal reads the node imperatively and only receives drag-state renders, so the default chip still shows the old title until another hover sample renders it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlay reads node without subscribing
- confidence: sure

## Hold-to-drag lets touches scroll in a same-origin iframe portal
- where: src/react/dnd/pointerDrag.ts:216 (trackPress)
- scenario: Portal a touchScroll="hold" DragHandle into a scrollable same-origin iframe. The press and release listeners bind to the iframe window, but both touchmove guard retains bind to the outer global window. After holding, a swipe can scroll the iframe and cancel the drag because the claimed touch moves never pass through the guard.
- evidence: read
- severity: medium
- fix: src/dnd/touchHold-dom.ts, src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts
- size: design
- cause: touchmove guard bound to the global window
- confidence: sure

## A horizontal flow container with one child puts the incoming pane on the wrong side
- where: src/react/dnd/useDropIntentTarget.ts:210 (useDropIntentTarget)
- scenario: A CSS flex row in flow mode contains one pane and declares no axis. Drop an incoming pane to the right of the existing pane, with the cursor in its upper half. axisFromRects returns y for a single rect, so midpoint testing inserts before the pane even though the cursor is on its right.
- evidence: read
- severity: medium
- fix: src/dnd/insertionIndex.ts
- size: function
- cause: flow axis fallback ignores the flex direction
- confidence: sure

## The active drop preview keeps pre-zoom hit boxes
- where: src/react/dnd/useDropIntentTarget.ts:176 (useDropIntentTarget)
- scenario: Start previewing a drop in a strip displayed at scale 1, then change its view scale to 2 while the pointer stays in the target. The cached unpreviewed child rects are only translated by the anchor delta. Even at an unchanged origin their midpoints and edge bands should move with the scaled layout, so the next hover or release can select the old seam or split band.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview geometry cache handles translation only
- confidence: sure

## Grid cell picking ignores the target element's own scroll offset
- where: src/react/dnd/useDropIntentTarget.ts:204 (useDropIntentTarget)
- scenario: Give the target grid box overflow:auto and scroll its overflowing content down one row. A cursor over an empty cell is converted relative to the stationary border box, so cellAt tests one row above the pointer and can select the wrong cell or fall back to an ordinary insert. The conversion needs to include scroll within the measured box.
- evidence: read
- severity: medium
- fix: src/view-dom.ts
- size: function
- cause: border-box coordinates passed to content-space cell lookup
- confidence: sure

## The layout preview passes a scrolled box's viewport point as a layout cursor
- where: src/react/dnd/useDropPreview.ts:99 (localCursor)
- scenario: Use a cursor-sensitive strategy in an overflow:auto container whose layout box has scrolled 100 layout pixels. The preview passes the position from the visible box origin, so the strategy sees the cursor 100 pixels above its position in the layout and can draw the preview in the wrong place.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: border-box coordinates passed as content-space cursor
- confidence: sure

## The layout split shade can disappear behind a positive-depth pane
- where: src/react/dnd/useDropPreview.ts:126 (splitPreviewStyle)
- scenario: A split preview lays out the incoming half at the depth of a pane above other layers. Its shade gets no zIndex, so it paints below overlapping positioned panes with positive zIndex. The element-mode path explicitly preserves depth, and the layout-mode shade likewise needs to paint at its preview half's depth.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layout-mode shade drops the preview rect's depth
- confidence: likely

## A throwing drop callback allows the release click to activate controls
- where: src/react/dnd/pointerDrag.ts:181 (trackPress)
- scenario: A typed custom dropIntent callback throws on the final pointerup sample, after working on pointermove. The engine cancels and rethrows, and the press already removed its listeners. swallowNextClick is skipped, so clicking a button used as a grip can run its ordinary action at drag release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: click suppression runs only after a successful drop call
- confidence: sure

## An explicit drag handle starts a pane drag from its portaled dialog
- where: src/react/dnd/useDragHandle.ts:97 (useDragHandle)
- scenario: A pane's title-bar DragHandle contains a menu that React portals to document.body. Press and move inside the menu. React bubbles the press to the title bar through its component tree. The hook checks whether a nested grip is contained but never checks whether the actual target is inside the title bar, so the unrelated menu gesture starts dragging the pane.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: React bubbling treated as DOM containment
- confidence: sure

## Changing touchScroll to true leaves a pending hold armed
- where: src/react/dnd/useReorderSources.ts:114 (useReorderSources)
- scenario: Start a touch hold on a reorder source, then switch the container to touchScroll:true before the delay expires. The mount-level guard releases its retain, but the press cleanup does not run for that option change and the pending hold still retains the guard. It can start a drag and prevent scrolling after the UI has switched to leaving all touches to the page. A DragHandle changing the same prop has the same outstanding-press behavior.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts
- size: line
- cause: pending-press lifetime omits the touch mode
- confidence: sure

## A nested scroll-enabled grip inherits the outer pane's touch block
- where: src/react/dnd/useReorderSources.ts:171 (useReorderSources)
- scenario: A reorder:true pane contains a nested DragHandle with touchScroll:true, and both are within the same scrollable page. The outer reorder grip correctly declines that pointerdown and the inner handle also leaves it alone, but the outer wrapper's touch-action:none still applies to its subtree. A swipe on the inner handle neither scrolls nor drags, contrary to its declared touch policy.
- evidence: read
- severity: medium
- fix: src/react/dnd/DragHandle.tsx
- size: design
- cause: whole-wrapper touch action overrides nested gesture policy
- confidence: sure

## The stack model can report a different active tab from the preview body
- where: src/react/dnd/useStack.ts:62 (useStack)
- scenario: In an unconfigured stack with a visible tab A, a custom dropIntent returns an insert at index 0 for an incoming tab B. During preview the layout receives B first and places it as the fallback active pane. useStack searches placements only for current children, finds no match, and reports A even though A is withheld from the preview layout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: preview active lookup restricted to pre-drop membership
- confidence: sure

## Custom drop resolvers receive zero depth for overlapping panes
- where: src/react/dnd/useDropIntentTarget.ts:172 (useDropIntentTarget)
- scenario: Follow the README's custom resolver example and call resolveDropIntent with split:true on a desktop container. Leave splitOnDrop unset because the custom resolver already requests splits. At a point covered by two panes whose CSS depths differ from DOM order, both rects arrive with z:0, so the later DOM pane wins even if it is visually underneath the other one.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: depth measurement gated only by built-in intent flags
- confidence: sure

## Custom split intents cannot claim a drop over a nested stack
- where: src/react/dnd/useDropIntentTarget.ts:136 (useDropIntentTarget)
- scenario: Give an outer Container the README's custom split resolver without setting splitOnDrop. An inner stack cedes its pane and the custom resolver would return a split there. The engine only asks enclosing targets marked splits, so it never calls the custom resolver at this point and the stack keeps the drop. The same resolver can split an ordinary pane elsewhere in the outer container.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts
- size: function
- cause: enclosing split capability inferred only from the built-in flag
- confidence: sure

## A drop target stays attached to the old element after a child-only render
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: A parent calls useDropTarget and passes its object ref into a child that replaces its host element when its own local state changes, for example switching from a div to a section. React updates the ref, but the parent's effect never reruns, so the engine still measures the detached div and cannot drop on the replacement.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref retargeting observed only on renders of the hook owner
- confidence: sure

## The default overlay uses the wrong viewport for drags inside an iframe
- where: src/react/dnd/DragProvider.tsx:145 (DragOverlayPortal)
- scenario: Mount a same-origin iframe portal with the drag handles and targets inside it. The drag controller samples coordinates relative to the iframe, but the provider puts the fixed overlay in the outer document. With the iframe offset from the page origin, the ghost displays away from the cursor and can appear outside the iframe entirely.
- evidence: read
- severity: low
- fix: src/dnd/DragController.ts
- size: function
- cause: overlay portal uses the global document instead of the gesture document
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

<!-- done: 17 findings, files read: 12 -->
