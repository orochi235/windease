## An adopted layout loses every pane wrapper in focus lookup
- where: src/react/focus/domFocusAdapter.ts:90 (findInDomScope)
- scenario: Move a mounted layout from an iframe into its same-origin parent document with DOM adoption. Its wrappers keep the iframe's HTMLElement prototype, so wrapper lookup rejects the adopted elements against the parent document's HTMLElement constructor. Model focus can no longer reach those wrappers, and visibility-filtered keyboard navigation drops them.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: realm-sensitive DOM type checks
- confidence: sure

## Focus recovery misses a detached boxless tree arriving in a shadow root
- where: src/react/focus/ancestry-watch.ts:44 (watchArrival)
- scenario: Temporarily detach a mounted FocusProvider whose only child is a display:contents custom element with the pane rendered in its own open shadow root. After the removal is observed, attach the provider to a different shadow root in a later task. The document mutation observer cannot see the insertion, and the arrival observer measures only the boxless provider and light-DOM descendants. Nothing reports the visible pane acquiring its box, so the provider can retain its old home until an unrelated refresh.
- evidence: read
- severity: low
- size: function
- cause: arrival observation follows light children only
- confidence: sure

## A sibling's CSS transition can leave published pane coordinates at their old position
- where: src/react/focus/geometry-watch.ts:47 (watchGeometryShell)
- scenario: Place a fixed-width layout shell beside a sidebar in a fixed-width flex row. Transition the sidebar's width while the layout shell keeps its size and shifts sideways. The class mutation schedules a measurement near the start, and nothing observed by ResizeObserver changes size. The sidebar's transitionend is discarded because it is a sibling, leaving the published pane positions stale after the transition.
- evidence: read
- severity: medium
- size: function
- cause: movement event filter omits layout-affecting neighbors
- confidence: sure

## Arrow and Home keys can leave an editor whose element carries its own data-node
- where: src/react/focus/FocusProvider.tsx:601 (onKeyDown)
- scenario: Render a text input with an application data-node attribute inside a focusable pane. Focus the input and press Home with another sibling earlier in the layout. The handler treats the attribute as proof that the input is a pane wrapper, finds the real containing pane via focusOwner, prevents the input's default Home behavior and moves focus to the first pane.
- evidence: read
- severity: low
- size: function
- cause: wrapper identity inferred from attribute presence
- confidence: sure

## Old exclusions remain current after a nested pane's size floor changes
- where: src/react/focus/drawn-frame.ts:113 (describesChild)
- scenario: In an outer strip using overflowMode 'unplaced', an inner strip with a wide minimum on its only child crowds out the next pane. Lower that grandchild's minimum with setHints, then query the old geometry against store.truth before React redraws. The inner strip is still nonempty and its own hints and placement are identical, so isCurrent still treats the old exclusion as authoritative even though the reduced effective minimum lets the next pane fit.
- evidence: read
- severity: medium
- size: design
- cause: frame records direct hints without derived descendant limits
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
