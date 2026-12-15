## Holding the primary button after Escape lets the canceled drag click
- where: src/react/dnd/pointerDrag.ts:93 (consumeReleaseClick)
- scenario: Start dragging from a clickable grip, press Escape, then keep the primary button down for more than two seconds before releasing over the grip. The release watcher has expired, so the browser's release click activates the grip. Canceling a drag should consume that gesture's click even if the release is delayed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release watcher expires before the pressed pointer releases
- confidence: likely

## Wrapped flex items on the same line can be treated as separate drop rows
- where: src/react/dnd/useDropIntentTarget.ts:192 (flowDropIntent)
- scenario: Use a 200px-tall wrapping row flex zone with align-content: stretch and two lines of 20px-tall children. A full-width child occupies the first line. B and C share the second line, with align-self: flex-start on B and align-self: flex-end on C. Their vertical bounds do not overlap. Drop to the left of B at the height of C. The resolver scans only C and inserts after B, although the cursor's main-axis position is before both items in that line.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross-axis bounding-box overlap stands in for flex line membership
- confidence: likely

## A nested stack can lose its selected-tab indicator during an outer drop preview
- where: src/react/dnd/useStack.ts:64 (useStack)
- scenario: Render a nested stack's tab strip in chrome outside that stack's own layout scope, so it inherits the outer container's layout and normally gets its active tab from config. Hover an incoming card over the outer container with a live insert preview. The outer layout places the incoming card and publishes its previewSourceId, so the nested stack reports activeId undefined while its selected tab is still showing.
- evidence: read
- severity: medium
- fix: src/react/LayoutContext.tsx, src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: design
- cause: preview placement is read without checking the layout scope's container
- confidence: sure

## A stack can hand a custom inner split to an enclosing target
- where: src/react/dnd/useDropIntentTarget.ts:290 (useDropIntentTarget)
- scenario: Register a stack's built-in target with splitting off, then add a useDropTarget override for the same stack id whose getDropIntent returns a split onto the shown pane. Hover over that pane where an enclosing target also resolves a split. The built-in cedes callback calls its own registration's resolver, sees an insert, and hands the drop to the enclosing target. The effective inner resolver asks for a split, which should keep the drop in the stack.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/targets.ts, src/dnd/DragEngine/types.ts, src/dnd/DragController.ts
- size: design
- cause: handoff consults the original resolver instead of the effective layered resolver
- confidence: sure

## A drop target stays attached to the old element when a child replaces the ref
- where: src/react/dnd/useDropTarget.ts:32 (useDropRegistration)
- scenario: A parent calls useDropTarget with a stable ref, then passes that ref to a child that owns the target element. The child switches from a section to a div using its local state. React updates ref.current, but the parent's layout effect does not run on the child's local update. The controller remains registered against the detached section, so the visible div cannot receive drops until the parent happens to rerender.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref changes are sampled only when the hook owner commits
- confidence: sure

## The README custom resolver uses the wrong insertion index on a paged container
- where: src/react/dnd/useDropIntentTarget.ts:430 (useDropIntentTarget)
- scenario: Copy the README's dropIntent example onto a paged Container. With A and B visible to the store but only B drawn on the current page, aiming before B returns a drawn seam of 0. The hook forwards it as visible index 0, placing the incoming child before A instead of immediately before B. The example needs to map insert results through visibleIndex, as the accompanying text describes.
- evidence: read
- severity: low
- fix: README.md
- size: function
- cause: example returns a drawn seam where a visible seam is required
- confidence: sure

## Imperative drags from an iframe render the overlay in the parent document
- where: src/react/dnd/DragProvider.tsx:150 (DragOverlayPortal)
- scenario: A React app portals its drag UI into a same-origin iframe and uses useDragController().tryBegin(id, { targetWindow: iframe.contentWindow, cursor }) to drive a drag there. The controller filters targets and interprets cursor coordinates in the iframe, but only trackPress populates documentForDrag. The overlay falls back to the parent document body and uses the iframe-relative cursor there. The ghost and global cursor style should appear in the iframe.
- evidence: read
- severity: medium
- fix: src/dnd/DragController.ts
- size: function
- cause: overlay document and controller window are tracked through separate entry points
- confidence: sure

## Insertion beside a single CSS grid child uses the vertical midpoint
- where: src/react/dnd/useDropIntentTarget.ts:126 (flowAxis)
- scenario: A flow zone uses display: grid with two columns and ordinary row auto-placement. It currently has one card. Drag a second card into the empty cell immediately to its right, with the pointer aligned to the top half of the existing card. The hook defaults to y on a single non-flex child and inserts the new card before it, pushing the existing card into the cell the user targeted. The next row-flow slot is after the existing card.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a single-child grid falls back to a vertical axis independent of auto-flow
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

<!-- done: 8 findings, files read: 12 -->
