## Moving a mounted layout into an iframe makes its pane wrappers invisible to focus lookup
- where: src/react/focus/domFocusAdapter.ts:90 (findInDomScope)
- scenario: Move a mounted FocusProvider subtree into a same-origin iframe using DOM adoption. The panes keep the original window's HTMLElement prototype, while lookup tests against the iframe's HTMLElement. The connected, visible panes are rejected, so the tab entry and model-to-DOM focus lookup fail.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: destination-realm instanceof check
- confidence: sure

## A sibling's CSS animation can leave focus geometry at its old position
- where: src/react/focus/geometry-watch.ts:47 (watchGeometryShell)
- scenario: In a fixed-size column, animate the margin of an ordinary header immediately above a focus geometry shell with animation-fill-mode: forwards. The shell slides without resizing. The class change can schedule a read near the start, but the animationend from the sibling fails both containment checks, and neither a resize nor an attribute mutation announces the final position. Geometry consumers can continue using the old coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: movement events filtered to ancestors and descendants
- confidence: sure

## Reordering a focused flow pane can drop DOM focus while leaving it selected
- where: src/react/focus/FocusProvider.tsx:324 (onOut)
- scenario: In a CSS-flow Container, reorder the focused pane so React moves its existing keyed DOM wrapper within the same parent. On a browser that emits focusout during the move, the wrapper is back in scope and visible by the blur microtask, and the provider root never moved. The callback treats the removal as an explicit blur and clears caret ownership and the pending presentation. The model keeps the pane selected while the DOM caret falls back to the page.
- evidence: read
- severity: medium
- fix: src/react/focus/ancestry-watch.ts
- size: function
- cause: blur distinguishes root removal but misses pane removal
- confidence: likely

## A sibling reorder leaves old pane coordinates marked current
- where: src/react/focus/drawn-frame.ts:121 (describesChild)
- scenario: Reorder two visible siblings in a layout where child order determines their positions, then query useGeometrySource in a store listener before React commits the new layout. The already-drawn pane still has the same attributes, so isCurrent returns true even though its slot changed. A spatial navigation query using those coordinates can choose the pane on the old side.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drawn-pane currency ignores sibling order
- confidence: sure

## With stacked modal dialogs and no active control, focus lookup can pick the lower dialog
- where: src/react/focus/domFocusAdapter.ts:193 (nativeModalFor)
- scenario: Open a modal, open a confirmation modal after it, and blur the confirmation's focused control before a FocusProvider inside the confirmation mounts. The active element falls back to the body and there is no remembered modal for this new provider. querySelector returns the first modal in document order, so the confirmation's visible wrappers are rejected even though it is the interactive topmost dialog.
- evidence: read
- severity: low
- fix:
- size: function
- cause: document order used as modal stack order
- confidence: sure

## Files read

src/react/focus/FocusBindingContext.ts
src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/css-visibility-events.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/drawn-frame.ts
src/react/focus/geometry-moves.ts
src/react/focus/geometry-owner.ts
src/react/focus/geometry-watch.ts
src/react/focus/pane-scopes.ts
src/react/focus/pane-tree.ts

<!-- done: 5 findings, files read: 11 -->
