## Moving an existing layout between iframe documents makes its panes undiscoverable
- where: src/react/focus/domFocusAdapter.ts:105 (findInDomScope)
- scenario: Render a provider with two panels in a same-origin iframe, then append its existing mount element into the outer document. The wrapper elements retain the iframe's HTMLElement prototype after adoption, so the lookup rejects both even after the provider rebinds to its new document. Programmatic focus and keyboard navigation cannot find the adopted panes.
- evidence: read
- severity: medium
- size: function
- cause: realm-sensitive element check against the current owner document
- confidence: sure

## Focus in a nested provider inside a closed shadow root can select the enclosing pane
- where: src/react/focus/FocusProvider.tsx:279 (onIn)
- scenario: A focusable outer panel contains a widget that mounts a separate FocusProvider inside its closed shadow root. Focus an inner pane while the outer provider has another panel selected. The outer listener sees the widget host as the event origin and calls focusNode on the enclosing panel before the inner provider sees the real target. The outer selection changes even though the event came from a separate focus scope.
- evidence: read
- severity: low
- size: design
- cause: ownership inferred from a retargeted event
- confidence: likely

## Modal lookup can select a covered dialog when focus is on the document body
- where: src/react/focus/domFocusAdapter.ts:193 (nativeModalFor)
- scenario: Open two native dialogs with showModal(), with the second above the first in both opening and document order. Blur the focused control in the top dialog and mount a FocusProvider there while focus is on body. With no remembered modal, the provider picks the first dialog in document order and excludes every pane in the top dialog from its roving stop and model-to-DOM focus.
- evidence: read
- severity: low
- size: design
- cause: DOM order used as a fallback for top-layer order
- confidence: sure

## Reparenting a focused pane within the same provider can permanently drop its caret
- where: src/react/focus/FocusProvider.tsx:324 (onOut)
- scenario: Focus a pane wrapper and synchronously move its DOM element with appendChild from one host to another inside the same provider, leaving the store selection unchanged. In a browser that fires focusout during removal, the wrapper is connected and visible again by the microtask. Only removals of the provider root and its ancestors are checked, so this is treated as an explicit blur. Visibility refresh runs after the caret has been given up, leaving the pane selected in the store but unfocused in the DOM.
- evidence: read
- severity: medium
- size: function
- cause: removal tracking covers the provider's ancestors only
- confidence: likely

## A nested strip's changed size floor can leave an old exclusion marked current
- where: src/react/focus/drawn-frame.ts:39 (drawnChild)
- scenario: A custom bounded strategy leaves a nested strip unplaced when the strip's derived minSize exceeds its viewport. Lower a visible grandchild's minSize so the outer strategy can now place the strip, then resolve visibility against truth before React has redrawn. The strip remains nonempty and none of the outer frame's captured fields change, so describesChild accepts the old exclusion and geometry can veto the new layout's open answer.
- evidence: read
- severity: medium
- size: design
- cause: frame omits descendant-derived layout limits
- confidence: sure

## A delayed visibility animation can leave the replacement pane out of the tab order
- where: src/react/focus/geometry-moves.ts:8 (MOVE_EVENTS)
- scenario: Use delayed CSS animations to hide the current pane and reveal a sibling at the same instant with visibility alone. At animationstart the visibility watcher recomputes the tab stop, but geometry still marks the now-visible sibling unplaced. Both panes can have tabIndex -1 through the animation until a Tab settlement or another measurement refreshes geometry.
- evidence: read
- severity: low
- size: line
- cause: geometry refresh listens to effect ends only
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

<!-- done: 6 findings, files read: 11 -->
