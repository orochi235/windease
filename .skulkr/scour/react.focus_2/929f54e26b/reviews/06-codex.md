## Flow geometry stays at the starting position after transform animations finish
- where: src/react/focus/useFlowGeometry.ts:178 (useFlowGeometry)
- scenario: Inside an open shadow root under a flow container, toggle a class that transitions a pane's transform by 120px. The class mutation measures while the transition is starting. The transform changes neither the element's ResizeObserver size nor any attribute when it finishes, and the flow observer has no transition or animation completion listener in that shadow root. The companion placement observer does not discover the descendant shadow root when its placements map is empty. The geometry source keeps supplying the early coordinates until another measurement trigger, instead of publishing the final position as its documentation promises.
- evidence: read
- severity: medium
- fix: src/react/focus/usePublishGeometry.ts
- size: function
- cause: missing CSS movement event subscriptions
- confidence: sure

## Flow geometry ignores attribute-driven movement outside its observer allowlist
- where: src/react/focus/useFlowGeometry.ts:250 (useFlowGeometry)
- scenario: A web component inside a flow container changes a shadow-internal wrapper's data-density attribute outside React, and CSS uses it to translate a slotted pane without resizing it. The pane's coordinates change without a resize or a watched mutation, so its published geometry remains stale. The placement publisher has no placed children, so it never installs its unfiltered observer in that descendant shadow root.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: line
- cause: fixed mutation attribute allowlist
- confidence: sure

## A zero-height flow root blocks keyboard navigation into its visible overflow
- where: src/react/focus/usePublishGeometry.ts:427 (usePublishGeometry)
- scenario: Mount a flow Zone with a nonzero width, height 0 and visible overflow, for example to lay a row of floating tools over the content below it. Its pane wrappers have positive dimensions and the flow hook publishes them. The root publisher nevertheless writes a rect with height 0, and the navigation resolver rejects that ancestor and prunes the whole subtree. A root that has no usable rect but draws visible panes should leave its bounds unmeasured for navigation.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: ancestor bounds used as a visibility gate for overflowing descendants
- confidence: sure

## Files read
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts
src/react/focus/usePublishGeometry.ts

<!-- done: 3 findings, files read: 4 -->
