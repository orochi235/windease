## Fitting moves unresolved logical inset and scroll-margin values out of their CSS scope
- where: src/react/container-layout/scoped-styles.ts:45 (useScopedStyles)
- scenario: Give a fitted Container `style={{ position: 'absolute', insetInlineStart: 'var(--offset)' }}` and declare `--offset: 24px` on its class. The logical inset becomes a physical inset on the parent frame, where the box's custom property is unavailable, so the frame loses its 24px offset. Logical scroll margins follow the same path. An authored `em` value also resolves using the frame's font instead of the box's.
- evidence: read
- severity: medium
- fix: src/react/container-layout/styles.ts, src/react/container-layout/logical.ts
- size: function
- cause: scope detection precedes logical edge expansion
- confidence: sure

## A view replaces a container's stylesheet transform
- where: src/react/container-layout/styles.ts:53 (viewedStyle)
- scenario: Give an unfitted Container a class with `transform: rotate(10deg)`, then set its `view` to scale 0.8. The generated inline transform suppresses the class rotation, so the box and its gesture axes snap upright as soon as the view changes. The view should compose with the box's transform as it does for a rotation authored inline.
- evidence: read
- severity: medium
- fix: src/react/container-layout/scoped-styles.ts
- size: function
- cause: transform composition only reads the inline transform list
- confidence: sure

## An authored margin equal to the overflow margin scrolls the container
- where: src/react/container-layout/overflow.ts:143 (useOverflowExtent)
- scenario: A desktop in an external scroller has a class setting `margin-left: 16px` and a window extending 16px beyond the layout's left edge. With the baseline CSS installed, the class wins the margin cascade, but the computed 16px matches the generated 16px. The origin hook scrolls away the authored margin even though the layout added none. The authored margin should remain visible.
- evidence: read
- severity: medium
- size: function
- cause: matching computed values cannot identify the winning CSS declaration
- confidence: sure

## An initially hidden workspace can save a zero-height zoom footprint
- where: src/react/Workspace.tsx:224 (isLaidOut)
- scenario: Mount a zoomed Workspace in a hidden tab with an explicit pixel width and an auto height supplied by its roots. The computed pixel width makes the layout test pass under the ancestor's `display: none`, but the wrapper has no measured height. Zoom takes the root out of flow and installs a zero intrinsic height. Showing the tab then leaves the workspace collapsed instead of first measuring the roots in flow.
- evidence: read
- severity: medium
- size: function
- cause: computed CSS dimensions treated as proof of a layout box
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
