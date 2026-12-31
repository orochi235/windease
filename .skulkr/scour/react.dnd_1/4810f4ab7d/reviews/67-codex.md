## A pending grip press blocks text selection elsewhere in the window
- where: src/react/dnd/pointerDrag.ts:466 (trackPress)
- scenario: Press and hold a grip with a pen, without moving far enough to drag, then select text with a mouse elsewhere in the same window. The pen's pending press prevents the mouse's selectstart while the grip remains eligible. The selection should be independent of the grip press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: window-wide selection suppression ignores the event origin
- confidence: sure

## A non-dragging touch can lose its native drag to a pending mouse grip press
- where: src/react/dnd/pointerDrag.ts:486 (trackPress)
- scenario: Press an ordinary grip with the mouse while a pen or finger is already down elsewhere on a native draggable element. If that earlier pointer starts a native drag before the mouse crosses its threshold, the window handler cancels dragstart. The earlier press was never recorded because rememberOtherPress only sees presses after the grip press, so the unrelated native gesture is blocked.
- evidence: read
- severity: low
- fix:
- size: function
- cause: native drag suppression treats untracked pointers as the grip pointer
- confidence: likely

## A calculated CSS gutter sends an insertion to the preceding row
- where: src/react/dnd/flowSeams.ts:198 (flowDirection)
- scenario: Use a CSS flow container with two wrapped flex rows and row-gap: calc(10% + 8px). Drop in the part of the gutter nearer the first row, on the leading half of its first pane. The computed gap is a calc expression, so parsing it yields zero. The drop inserts before the first pane of the first row instead of before the next row, as it would with an equivalent pixel gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed-unit computed lengths are parsed as plain numbers
- confidence: sure

## Distributed space between placed grid columns behaves like a configured gutter
- where: src/react/dnd/flowSeams.ts:198 (flowDirection)
- scenario: Use an index-drop grid with column flow, two rows per column, fixed 100px cell widths, gap: 8 and justify: 'between' across a wide viewport. Drop near the first column in the extra horizontal space, above the midpoint of its last pane. The resolver inserts before the next column instead of taking the nearer first column's seam. The placed grid passes its configured gap, but the main gutter check uses Infinity and treats every amount of distributed space as an ordinary gutter.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: configured placed gap only reaches the spanning-pane branch
- confidence: sure

## A boxless flow pane is skipped when it retains an absolute position declaration
- where: src/react/dnd/flowSeams.ts:62 (flowInline)
- scenario: In a CSS flow container, a pane wrapper uses display: contents while keeping position: absolute from a shared class. It has one in-flow inline child. The wrapper generates no positioned box and the child participates in inline layout, but the drop resolver excludes the pane from insertion seams before inspecting its rendered children.
- evidence: read
- severity: low
- fix:
- size: line
- cause: position filtering runs before boxless wrapper handling
- confidence: sure

## Replacing the pressed icon blocks a whole-pane reorder inside its own modal
- where: src/react/dnd/pointerDrag.ts:439 (trackPress)
- scenario: Press an icon in a reorder: true pane inside an open modal. A pressed-state render replaces that icon before the pointer crosses the threshold. The grip path permits the replacement, but the modal watcher still uses the disconnected icon as its reference. It sees the pane's own modal as an external modal and refuses the drag. The surviving pane wrapper is still inside the original modal and should remain draggable.
- evidence: read
- severity: medium
- fix: src/react/dnd/useReorderSources.ts
- size: function
- cause: modal eligibility retains the transient pressed descendant
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/flowSeams.ts
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/paneGeometry.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 11 -->
