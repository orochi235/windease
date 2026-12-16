## A scroll wrapper across a shadow boundary is subtracted twice
- where: src/react/focus/usePublishGeometry.ts:271 (usePublishGeometry)
- scenario: Put a placed Container in a web component's slot and pass its shadow-tree overflow wrapper as scrollRef. At scale 1, scrolling the wrapper by 40px moves the measured shell up 40px. The wrapper does not DOM-contain the light-DOM shell, so the publisher subtracts the same 40px from every child again. Directional geometry should move by only the 40px the shell moved.
- evidence: read
- severity: medium
- size: line
- cause: DOM containment used for a composed-tree ancestor
- confidence: sure

## Measuring a flow grid drops its named grid areas
- where: src/react/measure.tsx:5 (MeasuredContent)
- scenario: Put a flow Zone with content sizing in a placed strip and style the Zone as a two-column grid with gridTemplateAreas set to '"tools body"'. Give its children gridArea values of 'tools' and 'body'. With measurement active, those children become grid items of the measurement div. It inherits the tracks but has no named areas, so the browser resolves the names against implicit grid lines instead of placing the children in the declared cells.
- evidence: read
- severity: medium
- size: line
- cause: missing gridTemplateAreas inheritance
- confidence: sure

## A separately rendered member keeps stale geometry when its wrapper scrolls
- where: src/react/focus/usePublishGeometry.ts:130 (usePublishGeometry)
- scenario: Render a member Zone with an explicit parentId inside an ordinary overflow wrapper, as a React sibling of its store parent's view. Its children initially publish from the member Zone's measured shell. Scrolling the wrapper moves that shell without resizing or rerendering it. The member has no scroll listener, and the store root's listener sees the wrapper as neither an ancestor nor a descendant, so it refreshes only its own publisher. Geometry consumers keep the member's old child coordinates until another refresh occurs.
- evidence: read
- severity: medium
- size: function
- cause: scroll observation assumes DOM nesting follows store membership
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 5 -->
