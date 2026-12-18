## Placed geometry stays stale when a CSS data attribute hides a pane
- where: src/react/focus/usePublishGeometry.ts:231 (usePublishGeometry)
- scenario: A placed pane has a fixed-size slot and a host toggles its visibility through a CSS rule such as `[data-state="closed"] [data-placement-box] { visibility: hidden }`. Changing only the ancestor's `data-state` in the DOM triggers neither the filtered mutation observer nor a resize or scroll. Geometry subscribers keep the visible pane's rect until some unrelated refresh, even though the same visibility change through a class is detected.
- evidence: read
- severity: medium
- size: function
- cause: mutation filter excludes attributes consulted indirectly by computed CSS
- confidence: sure

## A root that moves without resizing keeps its previous document origin
- where: src/react/focus/usePublishGeometry.ts:249 (usePublishGeometry)
- scenario: A root container sits below an accordion or a banner in normal document flow. An independently managed sibling above it expands without causing a React render of the root, moving the root and all its panes down while preserving their sizes. The observer watches the root subtree and ancestor attributes, and the root's ResizeObserver only sees size changes. The published root and child coordinates stay at the old Y positions until another event causes a refresh.
- evidence: read
- severity: medium
- size: design
- cause: root origin invalidation misses position-only layout changes outside the shell
- confidence: sure

## A layout-only duplicate can take geometry ownership from the view that draws the panes
- where: src/react/focus/usePublishGeometry.ts:334 (usePublishGeometry)
- scenario: Mount a visible `Container` with chrome for a paged root, then mount a second `Container` for that root without chrome. With children on another page, the second layout still has a nonempty `unplaced` array even though its rendered placement map is empty. The hook treats the second view as newly drawing children and transfers ownership to it. On refresh the first view drops its child rects and the second view has none to publish. The same ownership test also counts a flow container without chrome as drawing children.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: layout mode and strategy exclusions stand in for actual renderer participation
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 6 -->
