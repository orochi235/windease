## A depth toggle can throw after committing a cascade hold
- where: src/layout/desktop/dispatch.ts:165 (dispatchDesktop)
- scenario: Toggle the front window behind a move-locked cascaded sibling, so the gesture needs to write the sibling's displayed position first. A synchronous node.placementChanged listener on that sibling closes the toggled window. The callback then calls reorderInParent on the removed node and throws after the hold has already been stored. A listener that reparents the toggled window instead can cause a forced reorder in its new parent. The gesture should never apply its old reorder to a removed or reparented window.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts, src/store/move/reorder.ts
- size: design
- cause: placement notifications run between validation and reorder
- confidence: sure

## Shrinking a clamped move-locked window shifts its fixed edge
- where: src/layout/desktop/dispatch.ts:106 (resizeWindow)
- scenario: In a 400px-wide clamp: 'all' desktop, a 100px-wide move-locked window saved at x=400 shows at x=300. Drag its east edge 50px left. The patch saves width 50 while retaining x=400, so layout moves the west edge to x=350 and leaves the east edge at x=400. The west edge should hold and the active edge should follow the resize, or the gesture should refuse a resize it cannot perform without moving the window.
- evidence: read
- severity: medium
- fix: src/layout/desktop/resize.ts
- size: function
- cause: resize limits use shown coordinates while relayout clamps the saved coordinates
- confidence: sure

## Dragging one window pulls later move-locked windows out of their cascade slots
- where: src/layout/desktop/dispatch.ts:226 (dispatchDesktop)
- scenario: Open two windows with preferred sizes and no saved coordinates. Lock the second window's movement while it shows at (24,24), then drag the first. Saving explicit coordinates for the first removes it from the cascade, moving the locked second window to (0,0). Resizing the first has the same effect because resizeWindow also materializes its position. The locked sibling should keep its displayed position.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts
- size: design
- cause: gesture writes change implicit cascade slots without holding locked siblings
- confidence: sure

## A focus or click raise changes the position of move-locked cascade windows
- where: src/layout/desktop/place.ts:103 (placeWindows)
- scenario: Enable raise: 'focus' and show two overlapping cascaded windows, A then B. Lock A's movement and focus A. The store raises A by moving it after B, so the next desktop layout shows A at (24,24) instead of (0,0). The README promises that move lock holds the window's position while still allowing it to come to the front.
- evidence: read
- severity: medium
- fix: src/store/focus/focus.ts
- size: design
- cause: a depth-only store raise changes the order that determines cascade coordinates
- confidence: sure

## Minimized icons lose placement fields for inner strategies using LayoutItem.meta
- where: src/layout/desktop/place.ts:67 (layers)
- scenario: Wrap an icon layout that groups children by a custom placement field via the documented deprecated item.meta alias. A regular icon retains the field in both bags. Minimizing a window with the same field sends it to the icon layout with the field only on item.placement, so the same strategy loses the group for that window. Both aliases should expose the projected icon's placement.
- evidence: read
- severity: low
- fix: src/layout/desktop/place.ts
- size: line
- cause: icon projection populates only one placement alias
- confidence: sure

## Toggling a fallback shade's depth can swap which window is minimized to an icon
- where: src/layout/desktop/dispatch.ts:146 (dispatchDesktop)
- scenario: In an icon-minimizing desktop with a one-item icon grid, order the children as an open window, minimized A, minimized B. A gets the icon slot and B appears as the front shaded window. Toggling B's depth moves it ahead of both A and the open window. On the next layout B takes the icon slot and A becomes a shade, so the control changes which window is visible instead of sending B behind the open window.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts, src/layout/desktop/place.ts
- size: design
- cause: a depth-only action changes priority in the capacity-limited icon layer
- confidence: sure

## Desktop drag and resize lose pointer deltas while placement publication is throttled
- where: src/layout/desktop/dispatch.ts:201 (dispatchDesktop, resizeWindow)
- scenario: Configure Store with throttle.notifyMs of 100, then move a titled window twice by 10px before the next publish. Both dispatches start from the same published affordance rect, so both write the original x plus 10 instead of accumulating to original x plus 20. East-edge resizing similarly computes both new widths from the same published width. The pointer handler supplies incremental deltas, so the missing movement never arrives on the next publish.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: incremental gestures rebase on published geometry rather than current placement
- confidence: sure

## Mirroring a horizontal drag reveal can reverse the wrong axis
- where: src/layout/desktop/mirror.ts:65 (flipAffordance)
- scenario: A custom icon layout returns a reveal affordance with kind 'drag-x' and direction 1 for a hidden icon. The React RevealHandle tracks its horizontal delta. Under iconFrom: 'top-right', desktop mirrors the rect but leaves the reveal opening to the right, because only 'resize-x' is treated as horizontal. Dragging left as the mirrored slot opens fails to reveal the icon. Under 'bottom-left' the same horizontal gesture reverses even though X stays fixed.
- evidence: read
- severity: low
- fix: src/react/RevealHandle.tsx
- size: line
- cause: mirror and reveal renderer use different axis predicates
- confidence: sure

## Files read
src/layout/desktop/config.ts
src/layout/desktop/dispatch.ts
src/layout/desktop/index.ts
src/layout/desktop/layout.ts
src/layout/desktop/mirror.ts
src/layout/desktop/place.ts
src/layout/desktop/resize.ts
src/layout/desktop/strategy.ts

<!-- done: 8 findings, files read: 8 -->
