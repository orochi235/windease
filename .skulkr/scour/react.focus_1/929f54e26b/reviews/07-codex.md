## A sibling visibility change can leave a newly placed pane marked unplaced
- where: src/react/focus/drawn-frame.ts:77 (describesChild)
- scenario: A height-limited shelf or flowed page leaves B unplaced while A is visible. Hide A and query the new tree before React redraws it. Hiding A retains the child order and B's own fields, so the old exclusion still passes the currency check even if the new layout places B.
- evidence: read
- severity: medium
- size: function
- cause: currency of an exclusion checks child order but omits changes to the siblings occupying that order
- confidence: sure

## Changing a pane's sizing hints leaves its old placement verdict current
- where: src/react/focus/drawn-frame.ts:22 (drawnChild)
- scenario: A pane with a preferred height larger than a bounded shelf is left out. Reduce its preferred height to fit. Before redraw, the frame still describes the pane as current and can veto it with the old unplaced measurement, even when a fresh layout finds room for it.
- evidence: read
- severity: medium
- size: function
- cause: frame snapshot omits layout hints
- confidence: sure

## Nested geometry providers inherit ownership from a different registry
- where: src/react/focus/geometry-owner.ts:49 (createGeometryOwner)
- scenario: A pane's chrome embeds an independent workspace with its own store and GeometryProvider. The outer Container still supplies its geometry owner through React context. If the inner workspace reuses the outer container's node ID, usePublishGeometry returns the outer owner, so the inner registry never registers an owner for that root. If the IDs differ, a hidden or inactive outer owner can still veto ownership inside the separate registry. The inner workspace should publish to its own registry.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: inherited ownership is used without matching registries
- confidence: sure

## A widget can stop DOM focus from reaching the pane binding
- where: src/react/focus/FocusProvider.tsx:313 (FocusProvider)
- scenario: A widget in pane B stops propagation of its native focusin event, and the user tabs from pane A into its input. The document capture handler sees an in-scope focus and returns, while the widget prevents the bubbling handler from running. Model focus remains on A, so the roving stop and F6's starting point still describe A.
- evidence: read
- severity: medium
- size: function
- cause: focus synchronization depends on focusin bubbling through widget code
- confidence: sure

## A shadow wrapper that delegates focus can feed presentation back into the model
- where: src/react/focus/FocusProvider.tsx:249 (focusFrom)
- scenario: Programmatically select a focusable container A whose open shadow root delegates focus to an input in its nested pane B. Calling A's wrapper focus dispatches focusin with the input as the first composed-path element. The guard only matches A's wrapper, so the provider treats the adapter's own focus event as a user selection of B and overwrites the commanded selection.
- evidence: read
- severity: low
- size: function
- cause: adapter feedback guard only recognizes exact wrapper targets
- confidence: sure

## Geometry and tab stops miss CSS-only changes during animations that never end
- where: src/react/focus/css-visibility-events.ts:2 (CSS_VISIBILITY_EVENTS)
- scenario: A host applies a repeating CSS keyframe animation that alternates visibility on a pane wrapper without changing its size. The pane can stay the only wrapper stamped with tabindex 0 while hidden, even though a second pane is visible. An infinite animation produces no animationend, so in the absence of unrelated updates neither the visibility watcher nor geometry move listeners recheck it.
- evidence: read
- severity: low
- fix: src/react/focus/visibility-watch.ts, src/react/focus/geometry-moves.ts
- size: design
- cause: CSS animation changes are sampled only at completion or cancellation
- confidence: sure

## Pane scope tracking misses a shadow root attached after registration
- where: src/react/focus/pane-scopes.ts:23 (paneTrees)
- scenario: Render the first tabbable pane under a custom element before that element is defined. When the element upgrades it attaches an open shadow root with no matching slot for the pane. The original tree receives no child-list or attribute mutation from attachShadow, and the new tree has no slot listener because it was absent when the pane registered. Without some unrelated refresh, the now-undrawn pane can keep the only tabindex 0 while a second visible pane stays at -1.
- evidence: read
- severity: low
- fix: src/react/focus/visibility-watch.ts
- size: design
- cause: shadow discovery depends on a DOM notification from a tree already being watched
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
