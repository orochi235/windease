## Keyboard commands fail on a second rendering of the same pane
- where: src/react/focus/domFocusAdapter.ts:345 (focusWrapperId)
- scenario: Render the same container twice under one provider, with its first view hidden by CSS. Tab into the pane wrapper in the visible view. The roving stop can select that wrapper, but focusWrapperId compares it with the first matching wrapper, including the hidden copy. Arrow, Home, End and Shift+Arrow then skip their pane-wrapper branches.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: wrapper identity inferred from first selector match
- confidence: sure

## Native form state can leave the roving stop on a hidden pane
- where: src/react/focus/focus-style-watch.ts:41 (watchDocument)
- scenario: Put a native checkbox beside a layout and use a :has(:checked) rule to switch which of two fixed-size panes is visibility:hidden. Clicking the checkbox focuses it before the checked state changes. The check changes no attribute or box size, and the joint focus and geometry watcher subscribes to neither input nor change. Until another refresh, including the Tab handler, the hidden pane retains tabIndex 0 and the visible pane retains -1.
- evidence: read
- severity: low
- fix: src/react/focus/focus-style-watch.ts
- size: line
- cause: native state events missing from style invalidation
- confidence: sure

## Arrow navigation can use the arrangement of a different visible view
- where: src/react/focus/FocusProvider.tsx:626 (onKeyDown)
- scenario: Render two visible flow views of the same panes under one provider and reverse their horizontal order in the second using CSS. With B on the right of A in the first view, focus A there and press Right. Geometry is scoped to the provider and reads the preferred second view's boxes, where B is left of A. Right fails to move to the visible neighbor. The source layout host does not help on the flow path, which falls back to geometry.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/geometry-records.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: directional geometry lacks the originating view
- confidence: sure

## Files read

src/react/focus/FocusBindingContext.ts
src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/css-visibility-events.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/drawn-frame.ts
src/react/focus/focus-style-watch.ts
src/react/focus/geometry-moves.ts
src/react/focus/geometry-owner.ts
src/react/focus/geometry-records.ts
src/react/focus/geometry-watch.ts
src/react/focus/pane-scopes.ts
src/react/focus/pane-tree.ts

<!-- done: 3 findings, files read: 13 -->
