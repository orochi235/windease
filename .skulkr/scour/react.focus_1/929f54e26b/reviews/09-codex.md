## Hiding the last visible child leaves the old collapsed frame marked current after showing it again
- where: src/react/focus/drawn-frame.ts:28 (drawnChild)
- scenario: A strip contains a group held at a collapsed extent by collapsePolicy because its only registered child is hidden. Show that child and query the last drawn geometry against store.truth before React commits. The group's childOrder remains nonempty throughout, so isCurrent still reports true for the previously measured collapsed frame. Focus showing can therefore take the obsolete collapsed measurement as authoritative even when the current layout reports the group open.
- evidence: read
- severity: medium
- size: function
- cause: frame compares registration count instead of layout emptiness
- confidence: likely

## A sibling becoming hidden leaves a stale unplaced exclusion marked current
- where: src/react/focus/drawn-frame.ts:77 (describesChild)
- scenario: A grid with maxItems 2 draws A and B and leaves C unplaced. Hide A and query the last drawn geometry against store.truth before React commits. Hiding does not change childOrder, so isCurrent still reports true for C and its old measured exclusion can veto the layout's newly open answer.
- evidence: read
- severity: medium
- size: function
- cause: exclusion validity ignores changes to sibling layout eligibility
- confidence: likely

## A pending caret request can override a newer focus choice while publication is throttled
- where: src/react/focus/FocusProvider.tsx:398 (presentPending)
- scenario: Model focus on A publishes while its wrapper is unavailable, leaving a pending presentation. Tab into B before A mounts, with a focus dwell configured. The focusin handler selects B in truth but keeps the request for A, and published focus is still A. If A now mounts, onWrapperMount retries the stale request and moves the caret back to A until B publishes. The newer user selection should cancel the older presentation.
- evidence: read
- severity: medium
- size: line
- cause: pending presentation validates published focus only
- confidence: sure

## A delayed custom pane inside an open shadow root never receives pending focus
- where: src/react/focus/FocusProvider.tsx:476 (FocusProvider)
- scenario: Custom chrome renders a shadow host under FocusProvider and mounts its selected data-node wrapper later via a portal into the host's open shadow root. With no preset in that tree to register a pane scope, the initial focus request cannot find the wrapper and the subsequent insertion happens beyond the visibility observer's subtree. The DOM adapter could find the wrapper after insertion, but nothing retries the request until another unrelated update.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: design
- cause: open shadow lookup and pending-focus observation cover different trees
- confidence: sure

## A boxless shell can reattach to a new shadow tree without notifying its ancestry watcher
- where: src/react/focus/ancestry-watch.ts:37 (watchAncestry)
- scenario: A mounted FocusProvider uses the shipped display: contents style and contains a web component that also uses display: contents with its visible contents inside its own shadow root. Detach the provider's mount, let the observers settle, then append that mount directly to a different open shadow root. The old document's subtree observer cannot see the insertion, and the arrival observer walks only light children, so it observes no box that gains size. The provider retains its old shadow-boundary subscriptions until another event happens to resync it.
- evidence: read
- severity: low
- size: function
- cause: shadow contents omitted from detached arrival measurement
- confidence: likely

## A CSS-only visibility toggle can leave every visible pane outside the tab order
- where: src/react/focus/FocusProvider.tsx:476 (FocusProvider)
- scenario: A checkbox outside the focus root switches between two absolutely positioned panes through a CSS :checked sibling rule, with no transition. The browser updates the checkbox's checked property without changing an attribute. If A held the roving stop and the rule hides A and reveals B while the checkbox has focus, the provider neither recomputes on that input nor receives a geometry update when the containing box stays the same size. A keeps tabIndex 0 while hidden, and Tab skips visible B.
- evidence: read
- severity: medium
- fix: src/react/focus/visibility-watch.ts
- size: function
- cause: visibility invalidation misses form-state changes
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

<!-- done: 6 findings, files read: 8 -->
