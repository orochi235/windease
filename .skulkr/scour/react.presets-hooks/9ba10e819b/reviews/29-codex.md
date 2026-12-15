## Scrolling an outer wrapper leaves a flow root's child rects stale
- where: src/react/focus/usePublishGeometry.ts:127 (usePublishGeometry)
- scenario: Put a flow-mode root Container inside an overflow:auto wrapper, following the README's guidance that flow needs no scrollRef. Scrolling the wrapper moves the root and its panes. The wrapper is an ancestor of the shell, so the capture handler republishes only the root and never runs the flow measurement. The flow measurement listens inside the shell and observes size, neither of which catches this scroll. A consumer reading useGeometrySource gets the old child positions until a full refresh, even though the root's new position was published.
- evidence: read
- severity: low
- fix:
- size: function
- cause: descendant refresh keyed to containment in the root shell
- confidence: sure

## Fractional container borders shift every published child rect
- where: src/react/focus/usePublishGeometry.ts:243 (usePublishGeometry)
- scenario: On a display that supports fractional CSS borders, style a placed container with a 1.5px left border and place a child at x=0. The child's actual inset is 1.5px, but the publisher uses the rounded nonzero clientLeft and never reads the fractional computed border as its inset. The discrepancy grows with view scale and also affects the top axis. The content coordinate mapper in src/view-dom.ts preserves the computed border fraction and any scrollbar contribution.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: function
- cause: rounded DOM client inset preferred over computed border
- confidence: sure

## Width capped by layout leaves content height measured at the uncapped width
- where: src/react/measure.tsx:43 (MeasuredContent)
- scenario: Give a text pane both content-sizing axes and a max width below the length of a paragraph. The measurement div uses max-content width even after layout caps the pane, and the ResizeObserver reports the height of the unwrapped paragraph as its natural height. The measurement wrapper itself overflows sideways or is clipped by the pane instead of wrapping to the allocated width and reporting the resulting height.
- evidence: read
- severity: medium
- fix: src/react/styles.css, src/container-host/dom.ts
- size: design
- cause: width and height measured from the same unconstrained box
- confidence: sure

The brief also lists `src/react/presets.tsx`. It is absent at the frozen commit. Commit `4bf2f1c9` split it into modules under `src/react/presets/`. Those modules were outside the finding scope.

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

<!-- done: 3 findings, files read: 4 -->
