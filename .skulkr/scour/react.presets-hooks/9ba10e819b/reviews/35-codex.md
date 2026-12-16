## Scrolling inside a descendant shadow root leaves placed focus geometry stale
- where: src/react/focus/usePublishGeometry.ts:128 (usePublishGeometry)
- scenario: Render a nested Zone through a portal into a web component's shadow root under an ordinary document root, with a native scroller inside the shadow root around its rendered panes. Scrolling that element does not resize either shell or change layout state. The scroll event stays inside the shadow root, but only the outer publisher installs scroll listeners and it subscribes to its own ancestor boundaries. The registry retains the panes' old positions until a separate refresh.
- evidence: read
- severity: medium
- size: function
- cause: scroll subscriptions cover only the root publisher's DOM boundaries
- confidence: sure

## Measuring a flow grid drops its named grid areas
- where: src/react/measure.tsx:17 (MeasuredContent)
- scenario: Give a content-sized flow pane `display: grid`, `gridTemplateAreas: '"nav body"'`, and children styled with `gridArea: 'nav'` and `gridArea: 'body'`. PresetShell puts the children in MeasuredContent and enables inheritLayout. The inner grid inherits track sizes but has no named areas, so the children are placed on implicit tracks and the observer reads the resulting wrong size.
- evidence: read
- severity: medium
- size: line
- cause: gridTemplateAreas omitted from inherited layout
- confidence: sure

## Content-sized column flex zones measure the height already assigned by the parent
- where: src/react/measure.tsx:21 (MeasuredContent)
- scenario: Use the content-sized flow Zone pattern with a vertical strip and set the inner Zone's style to `display: 'flex', flexDirection: 'column'`. With a 100px fallback and two 24px children, the measurement box itself is a flex item with grow set to 1, so it grows to the 100px the strip already assigned. ResizeObserver feeds 100px back to the strip instead of the children's 48px natural height.
- evidence: read
- severity: medium
- size: line
- cause: flex growth feeds the assigned main-axis size back into measurement
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 5 -->
