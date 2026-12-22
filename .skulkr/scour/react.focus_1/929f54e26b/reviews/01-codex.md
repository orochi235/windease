## A focus scope can select a pane rendered by a different store
- where: src/react/focus/domFocusAdapter.ts:77 (findInFocusScope), src/react/focus/domFocusAdapter.ts:217 (focusOwner)
- scenario: Inside store A's FocusProvider, mount a nested Provider for store B without another FocusProvider. Render a pane named 'editor' in each store, with B's pane first in the DOM. Selecting A's editor moves the caret into B's editor because lookup checks only the nearest focus root and the node ID. Conversely, focusing B's editor can select A's editor. The renderer's store should determine whether the DOM element can represent A's node.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: focus scope checks omit renderer store ownership
- confidence: sure

## Keyboard cycling can undo a focus redirect from the host
- where: src/react/focus/FocusProvider.tsx:597 (onKeyDown)
- scenario: Select pane A in the store, then Tab to an independent control inside the focus scope. With A the only navigable pane, press F6. The same-selection branch focuses A's wrapper, whose onFocus handler redirects to an input in pane B. The provider adopts that input's owner in focusin, then onKeyDown immediately reselects A. The existing app-redirect behavior for model-to-DOM focus should also hold when cycling returns the current selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: redundant model focus write after synchronous DOM focus
- confidence: likely

## Focus presentation can pick a zero-size copy of a pane
- where: src/react/focus/domFocusAdapter.ts:188 (visibleFocusWrapper), src/react/focus/FocusProvider.tsx:377 (recompute)
- scenario: Render the same container in two views under one FocusProvider. Give the first view's copy of the selected pane a zero-by-zero CSS box while its second copy remains displayed at normal size. The first copy still passes the computed-style visibility test and wins wrapper lookup. Model-to-DOM presentation targets that box, and recompute rejects the selection based on that same box without looking for the reachable copy. Lookup should prefer the copy that can actually receive visible focus.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: first matching wrapper wins before box usability is considered
- confidence: sure

## Ancestry tracking can miss attachment into a shadow tree at zero size
- where: src/react/focus/ancestry-watch.ts:44 (watchAncestry)
- scenario: Detach a mounted focus scope, let the removal observer run, and reattach it to an existing open shadow tree while its root is display:none. The document observer cannot see insertion into the shadow tree, and ResizeObserver has no nonzero initial size to report. The scope retains its detached ancestry and its old subscriptions until some other refresh catches up. The watch should detect the new ancestry even if the branch is still hidden.
- evidence: read
- severity: low
- fix:
- size: design
- cause: shadow-tree arrival depends on a size notification
- confidence: likely

## Files read

src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts

<!-- done: 4 findings, files read: 5 -->
