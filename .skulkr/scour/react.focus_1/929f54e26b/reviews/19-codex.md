## Arrow, Home and End navigation fails on a visible copy of a pane when an earlier copy exists
- where: src/react/focus/domFocusAdapter.ts:339 (focusWrapperId)
- scenario: Render a container twice in one focus scope and hide the first view with CSS. Tab reaches the visible copy of a pane because entry selection searches for a visible wrapper. Press Right, Home, End or Shift+Right on that copy. The identity check compares it with the first wrapper found without a visibility filter and returns null, so the key follows the content path and never initiates pane navigation or rearrangement.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: wrapper identity reduced to the first copy
- confidence: sure

## A checkbox can reveal a requested pane without delivering its pending focus
- where: src/react/focus/focus-style-watch.ts:23 (watchDocument)
- scenario: Use the checkbox-driven visibility pattern in e2e/focus-settle.spec.ts with a fixed-size pane initially hidden by visibility. With the checkbox already focused, call store.focusNode for the hidden pane, then press Space to reveal it. The request waits for a visibility refresh, but the checked property changes without an attribute mutation or resize and the watcher registers no input or change listener. The pane stays unfocused until another event happens to refresh visibility.
- evidence: read
- severity: medium
- fix: src/react/focus/focus-style-watch.ts
- size: line
- cause: form state events omitted from style observation
- confidence: sure

## Enabling raise makes an ordinary strip reorder look current before redraw
- where: src/react/focus/drawn-frame.ts:180 (describesChild)
- scenario: Draw a strip configured with raise: 'click' and children a, b, c. Save its drawn frame, then call setChildOrder with b, a, c. The old frame still describes a and b because any configured raise mode bypasses the order check. Their strip slots have changed and sameChildFrame already treats the relative-order change as invalidating those panes.
- evidence: read
- severity: low
- fix: src/react/focus/drawn-frame.ts
- size: function
- cause: raise configuration used as a proxy for geometry-preserving order changes
- confidence: sure

## Two focus scopes sharing a store both announce the same pane closure
- where: src/react/focus/FocusProvider.tsx:480 (FocusProvider)
- scenario: Use the nested shared-store FocusProviders supported by the focus-scope tests, with announcements enabled. Close the focused pane from the inner scope and let the store emit focus.successor. Both bindings receive the same departure and populate their polite live regions, even though only one scope owned the caret. The two live regions announce the same closure.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: design
- cause: independent live regions subscribe to unscoped departures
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

<!-- done: 4 findings, files read: 13 -->
