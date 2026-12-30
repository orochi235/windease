## Fitting leaves logical inset and scroll-margin substitutions behind
- where: src/react/container-layout/scoped-styles.ts:45 (useScopedStyles)
- scenario: A fitted container supplies `insetInlineStart: 'var(--offset)'` and defines `--offset` on its own style or class → insetInlineStart is absent from FRAME_ITEM_STYLES when substitutions are selected, then physicalEdges turns it into a physical inset that splitFrameStyles moves onto the parent frame. The frame cannot resolve the box-local variable, so the inset is lost. Logical scroll margins take the same path.
- evidence: read
- severity: medium
- fix: src/react/container-layout/logical.ts, src/react/container-layout/styles.ts
- size: function
- cause: moved styles classified before logical edge conversion
- confidence: sure

## Applying a view erases a container’s stylesheet transform
- where: src/react/container-layout/styles.ts:53 (viewedStyle)
- scenario: Give a Container a class with `transform: rotate(10deg)`, then pan or zoom the Container with `view` → its rotation disappears when the view becomes nonidentity and returns at identity. The generated inline transform wins the cascade, and the composition path only reads the transform from the style prop. The authored transform should still apply around the view.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: design
- cause: transform composition omits the stylesheet transform
- confidence: sure

## Overflow compensation misses manual scrolling on the page
- where: src/react/container-layout/overflow.ts:362 (useOverflowOrigin)
- scenario: Use the page's scrolling element as scrollRef for a desktop with leading overflow. After compensation records a large scroll offset, manually scroll back, then bring a window on the leading side inward so the scroll range shrinks to your current offset → the clamp recovery can use the old large offset and scroll the page the wrong way. Page scroll events target the document, so the cached offset never follows the user. The layout host's observeScroll already handles this event target.
- evidence: read
- severity: medium
- fix: src/react/container-layout/overflow.ts
- size: line
- cause: page scroll listener attached to the scrolling element
- confidence: sure

## Resizing one workspace axis can overwrite the other axis’s size
- where: src/react/Workspace.tsx:751 (WorkspaceRoot)
- scenario: Put a root at a workspace corner with resize seams on both axes and apply `transform: skewY(55deg)` to its box. The measured bounding width depends on CSS width, and the bounding height also depends more strongly on CSS width than height. Both projections select CSS width. After dragging the horizontal and vertical seams, both stored extents are present, but the second write replaces the width from the first and CSS height is left alone. The root cannot hold both seam sizes even though the two dimensions can be solved independently for this skew.
- evidence: read
- severity: low
- fix: src/react/workspace-measure.ts
- size: design
- cause: independent axis projections can select the same CSS dimension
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
<!-- done: 4 findings, files read: 17 -->
