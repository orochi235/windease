## Placed geometry ignores the scrollbar inset on the left edge
- where: src/react/focus/usePublishGeometry.ts:215 (usePublishGeometry)
- scenario: A placed container scrolls vertically with its scrollbar on the left, as commonly happens for RTL content. Its absolutely positioned panes start inside the scrollbar gutter, but the publisher offsets the shell's border-box origin only by borderLeftWidth. The geometry source reports all of its panes one scrollbar-width too far left, which can change directional navigation between adjacent containers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: border width substituted for the client-area inset
- confidence: likely

## Scrolling inside a shadow tree leaves nested geometry stale
- where: src/react/focus/usePublishGeometry.ts:109 (usePublishGeometry)
- scenario: A root container has nested placed publishers and an intermediate overflow wrapper inside the same shadow root. Scrolling that wrapper moves the nested slots without changing the root's border-box size or any store record. Element scroll events do not cross the shadow boundary, so the window capture listener never calls refreshFlowGeometry and useGeometrySource().rectOf keeps the old positions until another refresh, such as a FocusProvider key press.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested scroll observation attached outside the shadow root
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx

`src/react/presets.tsx` is absent at the frozen commit. The React entry point exports the presets from `src/react/presets/index.ts`.

A repository metadata search inadvertently returned excerpts from earlier audit records after the findings above had already been written. Those excerpts did not inform the findings.

<!-- done: 2 findings, files read: 4 -->
