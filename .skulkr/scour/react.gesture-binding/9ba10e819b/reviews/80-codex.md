## Resolving logical edges overwrites earlier declarations with empty values
- where: src/react/container-layout/logical.ts:69 (physicalEdges)
- scenario: A fitted Container renders with style `{ marginLeft: 16, marginInlineStart: '' }` in LTR. The empty logical longhand replaces the physical margin with undefined in the generated styles, although the browser would clear only the logical declaration and keep the 16px physical margin. The same input can allow an overflow-origin margin to replace the consumer's physical margin.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty declarations participate in edge precedence
- confidence: sure

## Fitted logical insets and scroll margins lose box-scoped CSS values
- where: src/react/container-layout/scoped-styles.ts:45 (useScopedStyles)
- scenario: Give a fitted Container `position: 'relative'` and `insetInlineStart: 'var(--offset)'`, with its class defining `--offset: 24px` on the box. The logical inset is converted to a physical inset on the outer frame, but the variable is only defined on the inner box, so the inset has no effect. The moved-value resolver handles physical inset and scroll-margin properties but misses their logical equivalents. Logical lengths in em units also end up relative to the frame's font.
- evidence: read
- severity: medium
- fix: src/react/container-layout/styles.ts
- size: function
- cause: scope resolver and frame splitter classify logical properties differently
- confidence: sure

## A stylesheet transform vanishes when a container gains a view
- where: src/react/container-layout/styles.ts:53 (viewedStyle)
- scenario: Draw a Container with a class that sets `transform: rotate(15deg)`, then change its view from identity to scale 2. The generated inline transform supersedes the stylesheet rotation and the box snaps upright. A rotation supplied by the individual CSS `rotate` property survives the same change.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: design
- cause: composition reads the transform list only from inline props
- confidence: sure

## An animated overflow margin moves the origin before compensation kicks in
- where: src/react/container-layout/overflow.ts:143 (useOverflowExtent)
- scenario: In a scrolled desktop using the shipped stylesheet, give the Container `transition: margin-left 200ms` and drag a window past the left edge. The generated margin starts moving the container and all its other windows to the right. Compensation waits until the computed, animated margin reaches the exact requested size, then scrolls by the full amount at once. The origin is supposed to stay fixed while the leading margin changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an interpolated margin is treated as an authored override
- confidence: sure

## Page scrolling leaves the overflow-origin clamp recovery with an old offset
- where: src/react/container-layout/overflow.ts:362 (useOverflowOrigin)
- scenario: Use the document's scrolling element as `scrollRef` for a desktop. With 80px of generated top margin, scroll the page to a maximum offset of 300px, then remove the margin by moving the window that protrudes above the origin. The page scroll event fires on the document, so the hook's cached offset can still be 80px. Once the browser clamps 300px to 220px, the hook subtracts another 80px and jumps to 140px instead of preserving the visible origin at 220px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: viewport scroll listener attached to the scrolling element
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/container-controls.ts
src/react/container-layout/binding.ts
src/react/container-layout/layout.ts
src/react/container-layout/logical.ts
src/react/container-layout/overflow.ts
src/react/container-layout/scoped-styles.ts
src/react/container-layout/styles.ts
src/react/container/Container.tsx
src/react/container/declarative.tsx
src/react/container/flow.tsx
src/react/container/props.ts
src/react/container/store.tsx
src/react/css-length.ts

<!-- done: 5 findings, files read: 17 -->
