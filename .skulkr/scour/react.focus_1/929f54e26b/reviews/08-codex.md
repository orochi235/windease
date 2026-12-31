## A hidden sibling leaves obsolete capacity exclusions marked current
- where: src/react/focus/drawn-frame.ts:77 (describesChild)
- scenario: A grid with maxItems: 2 draws A and B and reports C unplaced. Hide A. Before React redraws, the current layout admits C, but its frame still reports current because the childOrder reference and C's own fields are unchanged. withGeometry can then veto the live layout's open answer using the old unplaced report.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: function
- cause: frame currency ignores layout inputs of siblings
- confidence: sure

## A detached provider can miss reinsertion into a hidden shadow subtree
- where: src/react/focus/ancestry-watch.ts:30 (watchAncestry)
- scenario: Move a mounted provider's host subtree through a detached staging area and insert it into another host's shadow root under display:none. The document observer cannot see the insertion and the observed boxes stay at zero size. The provider remains bound to its old ancestry and misses attribute changes on the new host while it is hidden.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx, src/react/focus/visibility-watch.ts
- size: design
- cause: shadow arrival depends on a resize
- confidence: likely

## Revealing a pane with a CSS animation can leave the layout without a Tab stop
- where: src/react/focus/css-visibility-events.ts:2 (CSS_VISIBILITY_EVENTS)
- scenario: A selected pane becomes visibility:hidden while a CSS animation has a positive delay. Recompute moves the Tab stop to another pane, or removes it if no other panes are visible. The first animation keyframe then switches the pane to visibility:visible while keeping the box at the same size. An infinite animation with visible keyframes never sends animationend, so the now-visible pane keeps its stale tabIndex until unrelated activity refreshes it.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: only effect completion or cancellation is observed
- confidence: sure

## Clearing model focus can leave the caret in a closed-shadow editor
- where: src/react/focus/domFocusAdapter.ts:277 (createDomFocusAdapter.present)
- scenario: A pane contains a custom editor with a closed shadow root and a focused input, as the README permits. blurAll clears the model selection. activeElementFor stops at the editor host, so the adapter calls blur on that host while the actual focused input keeps receiving keystrokes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: closed-shadow focus is retargeted to the host
- confidence: likely

## A still-open modal loses its protected tab ring when its focused element blurs
- where: src/react/focus/domFocusAdapter.ts:198 (visibleFocusWrapper)
- scenario: A native modal encloses one of several panes in a FocusProvider. The modal's input explicitly blurs without closing the dialog. On the next entry recompute, activeElement is body and the modal check no longer excludes panes outside the dialog. An outside pane can receive the only pane tabIndex 0 while the browser still makes it inert, leaving no reachable pane tab stop in the modal.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: modal membership is inferred from current DOM focus
- confidence: sure

## Presenting a throttled selection through delegatesFocus can reverse a newer focus command
- where: src/react/focus/FocusProvider.tsx:249 (focusFrom)
- scenario: A throttled store still publishes A while truth has already focused B. A FocusProvider mounts during that interval and presents A. A's pane wrapper has an open shadow root with delegatesFocus and an input. Calling wrapper.focus() focuses the input, which fails the exact applyingTarget comparison. The input's focusin resolves to A and calls focusNode(A), undoing B in truth.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: model-driven focus is suppressed only for the exact wrapper target
- confidence: sure

## Upgrading a custom element can leave its new projection tree unobserved
- where: src/react/focus/pane-scopes.ts:66 (createPaneScopes)
- scenario: Render a measured pane under a custom element before its definition loads. On upgrade, the element attaches an open shadow root and inserts a default slot whose stylesheet hides its assigned children with visibility:hidden. The pane's light DOM and size stay the same. No mutation reaches the old observers, and the first slotchange fires in the new, unobserved tree. The hidden pane retains its Tab stop until another refresh notices the shadow root.
- evidence: read
- severity: low
- fix: src/react/focus/visibility-watch.ts, src/react/focus/FocusProvider.tsx
- size: design
- cause: projection discovery requires an event from an already observed tree
- confidence: likely

## Files read

src/react/focus/FocusProvider.tsx
src/react/focus/ancestry-watch.ts
src/react/focus/css-visibility-events.ts
src/react/focus/domFocusAdapter.ts
src/react/focus/drawn-frame.ts
src/react/focus/geometry-moves.ts
src/react/focus/geometry-owner.ts
src/react/focus/pane-scopes.ts

<!-- done: 7 findings, files read: 8 -->
