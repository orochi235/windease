## Fixed-position descendants become pane-relative when flow content is measured
- where: src/react/measure.tsx:9 (MeasuredContent)
- scenario: A flow Panel declares `hints.sizing.h: 'content'` and renders a viewport-fixed toast with `position: fixed; bottom: 16px; right: 16px` inside its content. When the parent supplies natural-size observation, the inherited-layout wrapper applies `contain: layout` and becomes the toast's fixed-position containing block. The same toast is then anchored inside the pane and can move or be clipped as the pane moves, whereas enabling natural-height measurement should keep viewport-fixed content anchored to the viewport.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx
- size: function
- cause: layout containment establishes a fixed-position containing block
- confidence: sure

## A separately mounted member keeps stale child geometry after its shell resizes
- where: src/react/focus/usePublishGeometry.ts:262 (usePublishGeometry)
- scenario: Render a member's Container separately from its store parent's view, with a fixed layout viewport and host CSS that changes the shell width through a flex layout. Give the shell a CSS scale with its default centered transform origin. An adjacent flex item grows when its text changes, shrinking the shell and moving its transformed origin without a window resize, scroll, or attribute change. The member has no geometry ResizeObserver, and the binding's observer only checks whether the element changed, so subscribers keep child rectangles based on the old origin until another geometry refresh.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: line
- cause: geometry resize observation restricted to roots
- confidence: likely

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 2 findings, files read: 6 -->
