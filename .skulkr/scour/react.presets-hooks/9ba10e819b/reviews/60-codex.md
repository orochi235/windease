## Published pane coordinates stay stale when sibling content moves the root
- where: src/react/focus/usePublishGeometry.ts:249 (usePublishGeometry)
- scenario: Mount a fixed-size root Container below a banner in normal document flow, and read its pane through useGeometrySource. Let an image in the banner load and increase its height without resizing the root or scrolling the page. The pane moves down, but rectOf still reports its previous page coordinates until an unrelated refresh or a FocusProvider action requests one. The published rect should follow the pane's new position.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: geometry refresh observes size changes but misses position-only layout shifts outside the shell
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 1 findings, files read: 6 -->
