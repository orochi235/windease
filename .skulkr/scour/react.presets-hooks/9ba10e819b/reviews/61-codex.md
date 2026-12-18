## Assigned panes can keep focus geometry after their slot stops projecting them
- where: src/react/focus/usePublishGeometry.ts:448 (usePublishGeometry)
- scenario: Render a declarative placed Panel as a light-DOM child of a web component inside its Zone. The component initially projects the pane through a default shadow slot, then switches that slot to a named slot without changing the pane or its store placement. The slot change refreshes geometry, but scrolledSlots now walks only the shadow tree and returns no entry for the pane. Publication treats that exactly like a placement with no DOM visibility information and keeps a synthetic rectangle for the now-unprojected pane. The pane should stop contributing geometry while its wrapper is out of the composed tree.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: missing slot entry conflates unprojected wrappers with geometry-only placements
- confidence: sure

## Resizing a nested placed shell can leave its descendants' published geometry stale
- where: src/react/focus/usePublishGeometry.ts:263 (usePublishGeometry)
- scenario: Put a fixed-viewport nested Container inside a placed pane and give its shell a CSS percentage height and transform-origin at its center. Resize the surrounding chrome through CSS so the nested shell's height and transformed screen origin change while its explicit layout viewport stays fixed. With no React render, scroll, window resize, or watched DOM mutation, the nested shell's ResizeObserver in useElementBinding sees the same element and binding and returns without publishing. The registry retains descendant coordinates derived from the old shell frame until another refresh, even though the shell itself resized.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: line
- cause: refresh-on-resize observer restricted to roots
- confidence: likely

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 2 findings, files read: 6 -->
