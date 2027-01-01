## A boxless handle with bare text cannot start a mouse drag
- where: src/react/dnd/pointerDrag.ts:100 (gripShows)
- scenario: Render `<DragHandle touchScroll style={{ display: 'contents' }}>Move pane</DragHandle>` in a visible pane. The touch-scroll option skips the display binding that would give the text-only grip its own box. A mouse press on that text has no element below the grip in its event path, and the visibility check rejects the grip itself because it has display: contents. Moving past the threshold should drag the pane by mouse while leaving touch available for scrolling.
- evidence: read
- severity: low
- fix: src/react/dnd/DragHandle.tsx
- size: function
- cause: visible text requires an element box on the press path
- confidence: likely

## A dialog in a closed slot tree can open over a pending touch press without blocking it
- where: src/react/dnd/pointerDrag.ts:112 (watchModals)
- scenario: A web component projects a light-DOM DragHandle through a slot in its closed shadow root and opens a modal dialog in that same root during the handle's touch hold. The light-DOM handle's assignedSlot is null across the closed boundary, so rootsAroundGrip never includes the slot's root. Document hit-testing retargets the dialog to the shadow host and nativeModalAt cannot descend into its closed root. The hold can start a drag from the now-inert handle. This is the grip's own slot tree.
- evidence: read
- severity: low
- fix: src/react/dnd/useDragHandle.ts, src/react/dnd/pointerDrag.ts
- size: design
- cause: modal discovery loses the grip's closed slot ancestry
- confidence: likely

## A focused editor inside an explicit drag handle loses mouse selection when dragged
- where: src/react/dnd/useDragHandle.ts:156 (useDragHandle)
- scenario: Put a contenteditable title or an input in the title bar wrapped by DragHandle and drag across several letters to select them. The handle treats the text-field press as a valid pane press. Although trackPress detects the editor when deciding whether to suppress initial selection, crossing four pixels still begins the pane drag, clears the document selection, and captures the pointer. The editor should retain its editing gesture.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDragHandle.ts
- size: function
- cause: explicit handles omit the editor exclusion
- confidence: sure

## Fallback overlay ignores a popover opened over the drag in the same document
- where: src/react/dnd/overlayMount.ts:238 (onToggle)
- scenario: In a browser with the Popover API, an app's document-level beforetoggle policy cancels the library's manual overlay popover, so the ghost uses its fixed fallback in the body. During the drag the app opens an allowed popover in that document under the pointer. The toggle callback only calls raise(), which immediately returns in fallback mode. The fallback frame also skips resolving the mount when it has no front layer and is not provisional. The popover covers the ghost even though its open event was delivered.
- evidence: read
- severity: low
- fix: src/react/dnd/overlayMount.ts
- size: function
- cause: fallback ignores popover toggles
- confidence: sure

## Files read

src/react/dnd/DragContext.ts
src/react/dnd/DragHandle.tsx
src/react/dnd/DragProvider.tsx
src/react/dnd/defaultDragOverlay.tsx
src/react/dnd/nativeDrag.ts
src/react/dnd/overlayMount.ts
src/react/dnd/pointerDrag.ts
src/react/dnd/useDragHandle.ts
src/react/dnd/useDragState.ts

<!-- done: 4 findings, files read: 9 -->
