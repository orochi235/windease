## Duplicate root renderers can disagree about whether a pane is placed
- where: src/react/focus/usePublishGeometry.ts:203 (usePublishGeometry)
- scenario: Mount two views of the same root in one GeometryProvider, with a strip pane fitting in the larger view but overflowing into unplaced in the smaller view. When the larger view owns the root origin and the smaller view recomputes, the smaller view can overwrite the unplaced entry without supplying any child rectangles. The pane still has the larger view's live rectangle, but isPlaced returns false and directional navigation excludes it. Placement eligibility should come from the same view as the geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unplaced entries ignore root geometry ownership
- confidence: sure

## Published geometry rounds a fractional shell border before projecting it
- where: src/react/focus/usePublishGeometry.ts:243 (usePublishGeometry)
- scenario: Give a positioned Container a 1.5px left border at a device pixel ratio of 2 and apply a zoomed view. The pane starts at the actual border inset, but geometry uses the nonzero integer clientLeft instead of the fractional computed border, then scales the resulting error. The reported navigation rectangle should start at the drawn inset. The DOM view adapter already corrects this rounding for its coordinate conversion while preserving a left-side scrollbar.
- evidence: read
- severity: low
- fix: src/view-dom.ts
- size: line
- cause: rounded client inset takes precedence over computed border
- confidence: sure

## A content-width pane keeps drawing its contents at full intrinsic width after a cap or resize
- where: src/react/measure.tsx:42 (MeasuredContent)
- scenario: Put a panel with ordinary wrapping text and `hints.sizing.w: 'content'` in a horizontal strip and cap it with `hints.maxSize.w`, or resize it narrower using a gutter. The pane box shrinks, but the visible text still lives in the measurement div whose width is `max-content`. Text that would otherwise wrap at the new pane width overflows into its neighbor or is clipped. The intrinsic width should remain available to layout while visible content uses the allocated width.
- evidence: read
- severity: medium
- fix: src/react/styles.css
- size: design
- cause: intrinsic sizing is applied to the visible content wrapper
- confidence: sure

## Scrolls in a nested shadow tree leave published geometry stale
- where: src/react/focus/usePublishGeometry.ts:97 (usePublishGeometry)
- scenario: Render a registered root container in a shadow root whose host sits inside an overflow scroller in an outer shadow root. Scrolling the outer scroller moves the container in document coordinates without resizing it. Its element scroll event reaches neither the inner shadow root nor the window because it does not cross the outer shadow boundary. A consumer reading useGeometrySource after the scroll still sees the old rect until an unrelated refresh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll listeners omit enclosing shadow roots
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

`src/react/presets.tsx` is absent from the frozen commit.

<!-- done: 4 findings, files read: 4 -->
