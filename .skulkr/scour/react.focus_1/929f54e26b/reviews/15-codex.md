## Moving a mounted focus root into an iframe makes its existing panes disappear from focus lookup
- where: src/react/focus/domFocusAdapter.ts:105 (findInDomScope)
- scenario: Move a mounted layout's DOM subtree into a same-origin iframe using appendChild, which adopts the existing nodes. The pane wrappers keep their original HTMLElement prototype. Search uses the iframe's HTMLElement constructor and rejects every adopted wrapper, so a subsequent store focus selection cannot reach its visible pane and the provider cannot find a roving entry. The pointer ownership test has the same cross-realm check at FocusProvider.tsx:243 and treats an inside press as an outside press.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: destination realm used to identify adopted elements
- confidence: sure

## A finished transition on a sibling can leave a placed container's focus coordinates stale
- where: src/react/focus/geometry-watch.ts:47 (watchGeometryShell)
- scenario: Put two placed zones in a fixed-size workspace column with a fixed-height toolbar above one zone. Animate the toolbar's margin-bottom so it pushes that zone past the other zone without resizing either zone or their parent. The initiating mutation can report the initial position, then the toolbar's transitionend is discarded because it is a sibling. ResizeObserver cannot report the position change. Directional navigation can keep scoring the moved zone at its old position even after the transition finishes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: movement events filtered to ancestors and descendants
- confidence: sure

## A first zero-width fragment can exclude a focusable wrapper with visible later fragments
- where: src/react/focus/domFocusAdapter.ts:221 (visibleFocusWrapper)
- scenario: Register a custom focusable inline pane wrapper whose first fragment is an empty line and whose next fragment contains visible text. Its first client rect can have zero width while a later fragment has positive width and height. The provider rejects the whole pane as invisible, so it cannot present model focus on the wrapper or choose it for the roving stop.
- evidence: read
- severity: low
- fix:
- size: line
- cause: visibility decided from only the first fragment
- confidence: likely

## A newly bound layout can resolve the lower of two stacked native dialogs as active
- where: src/react/focus/domFocusAdapter.ts:193 (nativeModalFor)
- scenario: Open two sibling dialogs with showModal(), with the lower dialog first in document order. Blur the focused control in the top dialog so document focus returns to body, then mount a FocusProvider inside the top dialog. The provider has no remembered dialog and finds the lower one through querySelector. It rejects all its own panes as outside the modal and cannot present an existing store selection, although the top dialog is the interactive one.
- evidence: read
- severity: low
- fix:
- size: design
- cause: first DOM match used as the top-layer modal
- confidence: sure

## Shadow attachment can go unnoticed when an inline wrapper contains the measurable arrival box
- where: src/react/focus/ancestry-watch.ts:44 (watchAncestry)
- scenario: Mount a display:contents geometry shell in a detached tree. Give it an ordinary inline span containing a measurable inline-block pane, then attach the tree directly to an existing shadow root outside the watched ancestry. The document observer cannot see that insertion. Arrival observation stops at the inline span, which ResizeObserver does not report as a non-replaced inline box, and never watches the inline-block pane. The attachment alone does not rebind the geometry watcher or schedule a measurement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arrival traversal stops at non-observable inline elements
- confidence: likely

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
