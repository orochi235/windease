## A fallback ghost ignores popovers that open during the drag
- where: src/react/dnd/overlayMount.ts:238 (onToggle)
- scenario: In a browser with popover support, the app cancels the ghost host's `beforetoggle` as covered by the fallback tests. Start a drag, then open an app popover over the cursor in the same document. The toggle listener only calls `raise()`, which returns immediately in fallback mode. Without another change to trigger mount resolution, the ghost stays under the new popover.
- evidence: read
- severity: low
- size: function
- cause: toggle handling only updates the popover mount
- confidence: sure

## Reorder uses the slot's editability instead of the pressed element's
- where: src/react/dnd/nativeDrag.ts:46 (isEditable)
- scenario: Put an ordinary light-DOM label inside a reorder pane, and project it through a web component slot whose shadow wrapper has `contenteditable="true"`. The label has no editable DOM ancestor, but the press path includes the shadow wrapper. The helper returns true and the reorder source refuses to drag the label as if it were editor text.
- evidence: read
- severity: low
- size: function
- cause: editability derived from the composed event route
- confidence: sure

## Reorder starts pane drags from editable text in a design-mode document
- where: src/react/dnd/nativeDrag.ts:46 (isEditable)
- scenario: Mount a reorderable pane in an iframe document set to `designMode = 'on'` and drag across its text to select it. With no input element or explicit `contenteditable` attribute on the path, the helper returns false. The reorder handler claims the press, suppresses selection, and can move the pane.
- evidence: read
- severity: low
- size: function
- cause: document editability omitted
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

<!-- done: 3 findings, files read: 9 -->
