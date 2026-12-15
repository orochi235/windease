## An inactive duplicate renderer can publish children in a different location from their root
- where: src/react/focus/usePublishGeometry.ts:198 (usePublishGeometry)
- scenario: Render two Containers for the same root at x=0 and x=400 with children, as in the duplicate-root tests. After the x=400 renderer has published, commit a change only in the x=0 renderer that changes a child projection while leaving its root rect unchanged, such as adding a left border at a fixed border-box size. The root keeps its x=400 rect while children get x=0-based geometry. Even a keyboard refresh preserves the mismatched children because the x=400 renderer compares against its own prior writes and only checks that the registry has the keys.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: root and child geometry use independent ownership checks
- confidence: sure

## A duplicate renderer can mark a pane unplaced while the other renderer displays it
- where: src/react/focus/usePublishGeometry.ts:175 (usePublishGeometry)
- scenario: Render the same grid root twice, with a narrow fixed-cell grid viewport that withholds the last pane and a wider viewport that places all panes. The narrow renderer publishes an unplaced list; the wider renderer publishes the last pane's rect but never clears a list written by the narrow renderer. The geometry source returns a rect for the visible pane and false from isPlaced, so the focus resolver omits it even when the wider renderer supplies the live root and child geometry.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts, src/react/focus/useGeometrySource.ts
- size: design
- cause: placement and unplaced status have different publisher ownership
- confidence: sure

## A CSS-hidden nested Container still offers its descendants as keyboard targets
- where: src/react/focus/usePublishGeometry.ts:255 (usePublishGeometry)
- scenario: Place a child container inside a strategy-driven Container. In the child's chrome, put its recursive Container with a fixed viewport behind a local display:none toggle while keeping the outer placement and Store lifecycle visible. The recursive Container has a zero DOM box, but the fallback projects its fixed-viewport child placements from the outer slot. Directional navigation can pick a descendant inside the hidden chrome and move Store focus to a pane the browser cannot focus.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: boxless DOM is treated as an unmeasured layout
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

The requested `src/react/presets.tsx` is absent at frozen commit `e1de0e548cf3335f2e133675cbe63b23c24125e9`. Commit `4bf2f1c973f7eeb6330162239fd60e4a879e1ff2` split it into `src/react/presets/`.

<!-- done: 3 findings, files read: 4 -->
