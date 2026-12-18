## A preset can exclude the children its nested Container actually renders
- where: src/react/focus/usePublishGeometry.ts:367 (usePublishGeometry)
- scenario: Render a Zone with a nested Container for the same node ID and let the Container render the store children through chrome. The Zone has no JSX registry entries or imperative renderer for those children, so it reports them as undrawn. The nested Container shares the Zone's ownership token and publishes their rects, but the Zone also writes its exclusions into the same registry slot. With both publishing in the same commit or parent publishing last during a refresh, those visible children can remain excluded from navigation despite having rects.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts
- size: design
- cause: distinct child renderers overwrite one exclusion entry under shared ownership
- confidence: likely

## Attribute-driven visibility changes leave placed geometry published
- where: src/react/focus/usePublishGeometry.ts:220 (usePublishGeometry)
- scenario: A consumer wraps a placed panel in an element hidden through a CSS selector such as `[data-state="closed"] { visibility: hidden }`. A local React state change updates only that wrapper's data-state. The publisher does not render, no box resizes, and the observer filters out the attribute mutation. The geometry source continues to report the panel as placed with its old rect until an unrelated refresh. The same wrapper hidden through a class change is detected and has its rect removed.
- evidence: read
- severity: low
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: visibility invalidation only observes a fixed set of attribute names
- confidence: sure

## Files read
src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts
<!-- done: 2 findings, files read: 6 -->
