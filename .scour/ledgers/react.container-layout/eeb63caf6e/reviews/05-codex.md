## Zoom drops an explicitly inherited transform
- where: src/react/container-layout/styles.ts:54 (viewedStyle)
- scenario: A container has `style={{ transform: 'inherit' }}` under an ancestor whose computed transform is `rotate(10deg)`. At the identity the container inherits and applies its own rotation. Set `view.scale` to 2 and its own rotation disappears. The scope reader skips computing the authored transform because the inline value is present, and composition discards the keyword before replacing the declaration with the generated view.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: function
- cause: cascade-dependent transform treated as absent
- confidence: sure

## Without the baseline stylesheet, an explicit zero margin is replaced by overflow spacing
- where: src/react/container-layout/overflow.ts:322 (fallbackMargins)
- scenario: Render a scrolling desktop in a shadow root without the baseline stylesheet, with a local desktop class declaring `margin-left: 0`. A window extends 60px left of the viewport. The fallback reads the class's computed zero as an available side, writes an inline 60px margin over it, and scrolls by that amount. Loading the baseline stylesheet in the shadow root makes the same class win and prevents that shift.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero computed value conflates an authored margin with an undeclared side
- confidence: sure

## The inline overflow fallback animates the margin after applying the full scroll correction
- where: src/react/container-layout/overflow.ts:231 (useOverflowExtent)
- scenario: A scrolling desktop without the baseline stylesheet has `transition: margin-left 250ms` and first gains 100px of left overflow while enough scroll range already exists. The fallback returns a new inline margin for React to commit with that transition still active. The transition hold in the observer protects only the probe, so the viewport scrolls 100px immediately while the margin takes 250ms to reach 100px. Other windows visibly jump and then slide back instead of holding their screen position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transition hold ends before the fallback margin is committed
- confidence: sure

## A stationary drag preview keeps its old layout coordinates when its scroller moves
- where: src/react/container-layout/layout.ts:310 (useDropContainerLayout)
- scenario: Hold a drag preview over a container with `scrollRef` and wheel-scroll that wrapper without moving the pointer. The scroll binding republishes a layout with new visible geometry while retaining `layout.view` and the same preview sample. The memoized binding remains in place and the commit check skips remapping because the layout object changed. A cursor-following preview stays at the old layout point and scrolls away from the cursor until another sample or commit remaps it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview remapping ignores scroll-driven layout publications
- confidence: sure

## A stylesheet transform with cascade priority cancels the container view
- where: src/react/container-layout/styles.ts:68 (viewedStyle)
- scenario: A desktop uses a class declaring `transform: rotate(5deg) !important`, then the caller pans and zooms it with `view={{ x: 50, y: 0, scale: 2 }}`. The class transform still wins over the combined transform written in the normal inline style, so the layout publishes the new view but the DOM stays at the old pan and scale. A CSS keyframe animation targeting `transform` can suppress the generated view in the same way while it runs.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts, src/react/container/store.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: authored and generated transforms compete for one CSS property
- confidence: sure

## Files read

src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/scoped-styles.ts
src/react/container-layout/styles.ts

<!-- done: 5 findings, files read: 6 -->
