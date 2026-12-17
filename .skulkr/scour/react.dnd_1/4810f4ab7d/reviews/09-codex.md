## The drag overlay can disappear when a modal opens during the drag
- where: src/react/dnd/DragProvider.tsx:201 (useOverlayMount)
- scenario: Start a drag, then have the host open a modal dialog while the drag is active. The dialog and its backdrop enter the top layer above the overlay's existing manual popover. The ghost continues updating behind the dialog or opaque backdrop, where it can no longer follow the cursor visibly.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the overlay is added to the top layer only on mount
- confidence: likely

## A touch-scrolling nested reorder source can be trapped inside a touch-claiming drag handle
- where: src/react/dnd/DragHandle.tsx:60 (DragHandle)
- scenario: On a vertically scrolling page, wrap a pane in a default DragHandle and put a nested reorder list with touchScroll: true inside it. The list has no separate scroll box. The inner source leaves the swipe to the browser, and ownsPress refuses the outer drag because the press is inside the nested reorder source. The outer handle still imposes touch-action: none on the same touch path, so the swipe cannot scroll the page either.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/useReorderSources.ts, docs/concepts.md, README.md
- size: design
- cause: press ownership exempts nested sources while touch-action still covers them
- confidence: sure

## A release beyond the drag threshold can be treated as a click
- where: src/react/dnd/pointerDrag.ts:317 (trackPress/onUp)
- scenario: With a 4px threshold, press a handle, move 3px on the last delivered pointermove, then release 6px from the press while still over the handle. Only onMove checks travel. onUp reads begun as false and leaves the click alone even though the release crossed the threshold, so a tab can activate instead of dropping.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release coordinates are ignored until a drag has already started
- confidence: sure

## Native image dragging can take over a grip inside a closed shadow root
- where: src/react/dnd/pointerDrag.ts:149 (trackPress/suppressNativeDrag)
- scenario: Mount a DragHandle containing an image in a React root inside a web component's closed shadow root. The grip receives pointerdown, but the window's dragstart listener sees a path starting at the shadow host. Its containment guard rejects the event, and the explicit grip only sets draggable=false on the wrapper, so the descendant image can still start a native drag and cancel the pointer gesture.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: native drag suppression depends on an externally visible composed path
- confidence: sure

## A quick second touch can lose its click after a drag
- where: src/react/dnd/pointerDrag.ts:87 (swallowNextClick)
- scenario: On a browser that emits touch clicks as legacy MouseEvents without pointerId, drag a tab, release without generating a click, and immediately tap a tab at the same screen spot. The new touch has a different pointer ID so onPress keeps the old guard. The second touch's click has the same coordinates and no pointer ID to distinguish it, so the guard swallows that legitimate tap for up to 500ms.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the legacy click fallback matches coordinates without correlating a subsequent press
- confidence: sure

## A pending press can start a drag on a later mouse gesture across an iframe boundary
- where: src/react/dnd/pointerDrag.ts:358 (trackPress)
- scenario: Press a grip within 4px of the edge of its focused iframe. Move directly into the parent document before the child sees a threshold-crossing move, then release over the parent. The child window receives neither release nor a focus change and still tracks the old mouse press. Press on a plain element in the parent and move back into the iframe with the button held. The reused mouse pointer ID and primary button bit match the old press, so the iframe can begin dragging its grip without a fresh press there.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only active drags capture the pointer and pending presses survive a document exit
- confidence: likely

## Files read

src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 6 findings, files read: 7 -->
