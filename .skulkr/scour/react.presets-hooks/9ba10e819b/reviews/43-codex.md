## A CSS-hidden root leaves its children marked unplaced in the geometry registry
- where: src/react/focus/usePublishGeometry.ts:298 (usePublishGeometry)
- scenario: A mounted root publishes an unplaced child, then its host sets the root to `display: none` while keeping the JSX and store node mounted. Refreshing geometry drops the root's rect and ownership, skips the registry's unplaced-entry update, and clears the hook's cleanup reference. The child's stale `isPlaced() === false` survives even unmounting the hidden renderer. The registry should withdraw eligibility when it withdraws the owning geometry.
- evidence: read
- severity: medium
- size: function
- cause: ownership loss forgets the unplaced entry without removing it
- confidence: sure

## A nested container under a display-none shell still publishes child rects
- where: src/react/focus/usePublishGeometry.ts:340 (usePublishGeometry)
- scenario: Inside a placed Zone, set a nested container's shell style to `display: none` while leaving its store lifecycle visible. With a live root owner and the parent's strategy rect still present for the nested slot, the nested hook projects its children's strategy rects from an origin for the hidden shell. The public geometry source still returns child bounds and considers those children placed even though the browser renders none of them.
- evidence: read
- severity: medium
- size: function
- cause: the rendered-shell check only gates root measurement
- confidence: sure

## Throttled record updates erase a pane's existing content measurement
- where: src/react/measure.tsx:65 (MeasuredContent)
- scenario: Render a height-by-content pane through Container with a throttled Store, and update its title with setMeta. The publisher creates a new lifecycle view even though its state and live machine are unchanged. The measurement effect releases its observer, clearing the host's cached natural size, and installs a new observer whose first reading is asynchronous. A layout read in between uses fallback sizing, and repeated title updates repeat the reset.
- evidence: read
- severity: medium
- size: function
- cause: observer registration depends on the identity of a published lifecycle view
- confidence: sure

## A bounded shelf pane can stay unplaced when gradual widening makes room for it
- where: src/react/measure.tsx:91 (unplacedMeasureWidth)
- scenario: In a bounded shelf rendered through Container, start with a 100px-wide viewport tall enough for two 40px-high shelves. Put an 80px-wide pane first and a height-measured 40px-wide pane second, and let both place and settle. Shorten the viewport to 40px so the second pane becomes unplaced, then widen it to 110px and let the probe remeasure before widening it to 120px. The offscreen probe grew from 40px to 50px at 110px. Shelf uses that measured width, so it still cannot fit alongside the first pane at 120px. The two panes should fit at 120px at their established widths.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/AbsoluteWrapper.tsx
- size: design
- cause: the offscreen probe treats the last placed width as viewport-relative even for an intrinsically packed layout
- confidence: likely

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts
<!-- done: 4 findings, files read: 5 -->
