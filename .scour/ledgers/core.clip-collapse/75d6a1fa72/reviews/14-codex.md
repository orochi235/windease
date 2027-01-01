## An ancestor clip-path can suppress pointer tracking inside a top-layer dialog
- where: src/clip-box.ts:196 (pointInVisibleBox)
- scenario: Open a modal dialog from inside a clipped sidebar and put a pointer-observing container in the dialog outside the sidebar's clip. The browser draws the dialog in the top layer and the ancestor walker marks the sidebar aboveTopLayer, but the pointer test still applies the sidebar's shape and rejects the visible point.
- evidence: read
- severity: medium
- size: line
- cause: shape clipping ignores aboveTopLayer
- confidence: sure

## The observed element's own clip-path is ignored by pointer tracking
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: Give a pointer-observing container clip-path: inset(0 50% 0 0) and move over the removed right half. Its border box and ancestors pass the tests, so observePointer reports a point in an area where the container itself is clipped out.
- evidence: read
- severity: medium
- size: function
- cause: shape testing starts at the first ancestor
- confidence: sure

## An empty inset clip gains a visible area when rotated
- where: src/clip-path.ts:123 (clipPathBounds)
- scenario: A workspace root or its clipping ancestor has clip-path: inset(0 100% 0 0) and rotate: 45deg. The inset has zero width and paints no area, but transforming its vertical line produces a bounding rectangle with positive width and height. Workspace seam measurement can then leave a visible and interactive seam beside the fully clipped pane.
- evidence: read
- severity: medium
- size: function
- cause: a zero-area shape is bounded after transforming its edges
- confidence: sure

## Default departure projection drops the host's measured visible viewport
- where: src/collapse.ts:362 (projectedDepartureState)
- scenario: Attach a scrollable host whose typed depart hook uses context.layoutViewport to retain a visible anchor when a child leaves. The committed hook gets the measured visible rectangle from departureLayout, but the default projection used by projectContainerDeparture supplies only the full container dimensions, so it predicts the fallback state and a collapse policy reading that parent's state can give a different answer.
- evidence: read
- severity: medium
- size: function
- cause: the projected departure context omits layoutViewport
- confidence: sure

## Percentage-dependent rounding is discarded from individual CSS translations
- where: src/css-length.ts:45 (cssLength)
- scenario: Set translate: round(down, 50%, 16px) on a 200px pane. The percentage-dependent computed expression needs the pane's width to resolve to 96px. The length reader does not handle round and returns undefined, which the element-frame fallback treats as zero when mapping transformed coordinates.
- evidence: read
- severity: low
- size: function
- cause: the element geometry reader supports only four CSS math functions
- confidence: likely

## Drop admission loses the old slot of a promoted pane in an unthrottled store
- where: src/child-slot-projection.ts:19 (childSlotProjection)
- scenario: A host includes a two-pane autoUnsplit group by ID, and the destination strategy requires both destination slots when a pane is dropped out of that group into the group's parent. The preview maps the survivor to the included group. During admission inside the move, published is truth in an unthrottled store, so the starting parent lookup already returns the survivor's new parent. The filter sees the survivor's ID, excludes that slot and can reject the otherwise valid drop. The pre-move records are available to the admission caller.
- evidence: read
- severity: medium
- fix: src/child-slot-projection.ts, src/dnd/DragEngine/accept/check.ts
- size: function
- cause: mounted ancestry comes from the post-move view during admission
- confidence: sure

## A visibility-hidden container still receives layout pointer updates
- where: src/clip-box.ts:186 (pointInVisibleBox)
- scenario: Hide a pointer-observing container with visibility: hidden while retaining its layout space. Pointer moves over the underlying page still fall within the container's measured border box and pass the ancestor checks, so its strategy receives a pointer although the box is invisible. The computed visibility of the observed node would also handle an inherited hidden value and an explicit visible override.
- evidence: read
- severity: medium
- size: line
- cause: the observed element's computed visibility is never checked
- confidence: sure

## SVG fill-box clipping uses the wrong origin for offset artwork
- where: src/clip-box.ts:114 (shapeReference)
- scenario: Put a foreignObject at x=100 in an SVG group whose clip-path is inset(0) fill-box. The browser bases the clip on the group's painted bounds starting at x=100. The pointer test transforms into SVG user coordinates but uses the group's width and height with origin (0,0), so it can reject every visible point in the foreignObject when it is less than 100 units wide.
- evidence: read
- severity: medium
- fix: src/clip-box.ts, src/react/workspace-measure.ts
- size: function
- cause: SVG fill-box is treated as a zero-origin CSS content box
- confidence: sure

## Files read

src/child-slot-projection.ts
src/child-sort.ts
src/clip-box.ts
src/clip-path.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/css-length.ts

<!-- done: 8 findings, files read: 9 -->
