## Content-sized presets keep stale measurements after a chrome-only style change
- where: src/react/measure.tsx:29 (MeasuredContent)
- scenario: A height-by-content Panel has text of fixed height and changes its shell's vertical padding from 8px to 24px per side. The measurement observer watches only the inner div. Its content rect stays the same, so the cached natural height still includes the old padding and the layout allocates 32px too little.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts
- size: function
- cause: chrome dimensions sampled only on inner content resize
- confidence: sure

## Keyboard navigation retains stale geometry when a root moves without resizing
- where: src/react/focus/usePublishGeometry.ts:112 (usePublishGeometry)
- scenario: A fixed-size layout sits below a collapsible banner on a page with a second layout beside it. The banner expands in its own React subtree, moving the first layout down without resizing it or scrolling. The layout does not commit, and its ResizeObserver does not fire. Arrow navigation across the two layouts still scores the panes at their old vertical positions.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: design
- cause: placed geometry is refreshed only on layout commits, resizes, and scrolls
- confidence: sure

## Geometry deduplication keeps panes on the wrong side of the navigation size cutoff
- where: src/react/focus/usePublishGeometry.ts:219 (usePublishGeometry)
- scenario: A strip pane being resized at 50% zoom changes from 2.4 to 1.6 layout pixels wide while its top-left and height stay fixed. Its screen width goes from 1.2px to 0.8px. The 0.4px difference is suppressed, so the pane keeps its old navigable rect after dropping below the 1px cutoff.
- evidence: read
- severity: low
- fix:
- size: line
- cause: epsilon comparison ignores the navigation size threshold
- confidence: sure

## Layout-only containers advertise unmounted panes to keyboard navigation
- where: src/react/focus/usePublishGeometry.ts:213 (usePublishGeometry)
- scenario: A caller renders a store-driven Container with a strategy and an overlay but no chrome, for example to show its gutters without rendering its pane content. The render path emits no pane wrappers, but the hook publishes every placement. FocusProvider sees the visible focusable store nodes as keyboard candidates and can move store focus to a pane with no corresponding DOM element. Flow containers derive their candidates from rendered elements.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: publication uses strategy placements without checking the rendered children
- confidence: sure

`src/react/presets.tsx` is absent at the frozen commit. Commit `4bf2f1c` split it into modules under `src/react/presets/`.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 4 findings, files read: 4 -->
