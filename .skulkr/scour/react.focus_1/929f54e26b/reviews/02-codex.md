## A foreign pane sharing a node ID can drive and receive focus for the wrong store
- where: src/react/focus/domFocusAdapter.ts:64 (focusWrapper)
- scenario: Nest a second store's Provider without a second FocusProvider, as in the flow geometry coverage, and render a pane with the same ID as an outer pane before the outer pane. Both pass the focus root check. Presenting the outer selection can focus the foreign wrapper, and clicking a field in that wrapper can select the outer node through focusOwner. Both directions should use renderer ownership.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: DOM scope checks omit renderer store identity
- confidence: sure

## Hiding a focused pane in place can cancel caret restoration
- where: src/react/focus/FocusProvider.tsx:252 (onOut)
- scenario: Focus an input in pane A, then toggle an ancestor to display:none while keeping A mounted and selected in the store. In a browser that dispatches focusout to the document body on hiding, the deferred blur check still finds the input in scope and clears caret ownership. Showing A again leaves the caret on the body even though visibility refresh has a path to restore it when the layout lost it through DOM changes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the explicit-blur check treats hidden and visible connected targets alike
- confidence: likely

## Changes to a sibling in the provider's own shadow root can leave all visible panes out of the tab order
- where: src/react/focus/FocusProvider.tsx:462 (observeVisibility)
- scenario: Mount the provider in an open shadow root beside a host-owned element, with a CSS rule such as .hide-first ~ .windease-focus-root [data-node="a"] { visibility: hidden }. Focus A, then add hide-first to the sibling. This changes no pane size, store state, or stylesheet. The provider observes its own subtree and ancestors but skips its own shadow root, so it keeps A's tab stop while the browser skips A and all visible panes still have tabindex=-1.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the visibility observer omits the provider's containing shadow tree
- confidence: sure

## A press inside a provider in a closed shadow root clears its caret ownership
- where: src/react/focus/FocusProvider.tsx:193 (onPointerDown)
- scenario: Mount the whole provider inside a closed shadow root and press a nonfocusable drag surface while an input retains focus. The document capture listener sees a retargeted path without the provider and clears caret ownership and pending presentation. The shadow-root listener later sees the real path but cannot restore those values. If the drag replaces the wrapper without changing the selected ID, the provider then skips restoring the caret. A press inside the provider should preserve ownership.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the document handler treats retargeted presses as definitive
- confidence: likely

## Files read

src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts

<!-- done: 4 findings, files read: 5 -->
