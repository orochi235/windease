## Adopted panes disappear from DOM focus lookup
- where: src/react/focus/domFocusAdapter.ts:105 (findInDomScope)
- scenario: Render a workspace and move its mounted DOM subtree into a same-origin iframe document with adoptNode/appendChild. The wrappers retain their original JavaScript prototypes. The lookup tests them against the destination document's HTMLElement constructor, so visible wrappers vanish from keyboard navigation, the entry stop, and model-to-DOM focus.
- evidence: read
- severity: medium
- size: function
- cause: destination-realm instanceof check on adopted elements
- confidence: sure

## The pane tab stop can disappear after focus leaves the topmost modal's editor
- where: src/react/focus/domFocusAdapter.ts:193 (nativeModalFor)
- scenario: Open a light-DOM modal, then open a second modal in an open shadow tree with a pane layout inside it. If the second modal's editor blurs before this focus root has remembered the dialog, recomputing the entry stop finds the older dialog in the document and never searches the root's enclosing shadow tree. Every pane in the topmost dialog is rejected and loses its tab stop, even though the browser still allows focus there.
- evidence: read
- severity: low
- size: function
- cause: first document modal takes precedence over the focus root's enclosing modal
- confidence: likely

## An animation on a sibling can move a geometry shell without refreshing its rects
- where: src/react/focus/geometry-watch.ts:37 (onMove)
- scenario: Place a fixed-size focus layout beside a CSS-animated sidebar in a flex row. The sidebar animates its width, and the shell slides with it at a constant size while its ancestors also keep their size. The CSS effect-end event reaches the window listener, but is rejected because the sidebar is neither inside nor above the shell. No mutation or watched resize measures the final position, so stored geometry still gives the old position.
- evidence: read
- severity: medium
- size: function
- cause: movement event filter omits layout-affecting siblings
- confidence: sure

## A pointer press inside an adopted focus root is treated as an outside press
- where: src/react/focus/FocusProvider.tsx:237 (onPointerDown)
- scenario: Move a mounted workspace into a same-origin iframe document and press a drag grip inside the adopted focus root. The root still has its original realm's prototype, so the destination document's Element check misses it. The press clears caret ownership and pending presentation as if outside the layout, preventing restoration when dragging tears out the focused wrapper.
- evidence: read
- severity: medium
- size: line
- cause: destination-realm instanceof check on the event path
- confidence: sure

## A grandchild's new size floor leaves an obsolete exclusion marked current
- where: src/react/focus/drawn-frame.ts:29 (drawnChild)
- scenario: Use a size-bounded layout with a visible nested strip whose child's minSize makes a sibling fail to fit. Lower the inner pane's minSize and check geometry against the updated tree before React commits the next layout, for example from a store listener. The outer layout derives the strip's smaller floor from its child and can now admit the sibling. The outer frame still marks the old exclusion current because the strip's own hints, placement, visibility and empty status all match. Code consuming the exclusion can still skip a pane that the new layout admits.
- evidence: read
- severity: medium
- size: design
- cause: frame comparison omits descendant inputs to derived limits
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
