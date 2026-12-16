## Measuring a flow grid discards its named grid areas
- where: src/react/measure.tsx:15 (MeasuredContent)
- scenario: Put a Zone that uses CSS grid inside a placed strip and give the Zone content sizing. Set its gridTemplateAreas to '"nav main"' and assign the two descendants to those named areas. The measurement wrapper becomes the grid containing the descendants, but it inherits only the explicit track sizes and auto-placement settings. The named areas are missing, so the children can land on implicit tracks and the strip measures that layout instead of the declared grid.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing gridTemplateAreas inheritance
- confidence: sure

## A scroll wrapper across a shadow boundary is subtracted twice
- where: src/react/focus/usePublishGeometry.ts:271 (usePublishGeometry)
- scenario: Render a placed Container into an open shadow root and give it the scrollRef of the overflow wrapper around the shadow host. Scrolling the wrapper down 40px moves the measured shell up 40px. Element.contains does not cross the shadow boundary, so publication subtracts another 40px from each child's position at identity view. Directional focus compares these children against peers at the wrong positions even after refreshing geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: light DOM containment used for a composed ancestor
- confidence: sure

## Scroll offsets for placement slots inside shadow roots are skipped
- where: src/react/focus/usePublishGeometry.ts:53 (scrolledSlots)
- scenario: A placed Zone portals a declarative Panel into an open shadow root below the Zone's shell, inside a positioned overflow wrapper whose origin initially matches the shell. Portal context gives the Panel its normal strategy placement box. After that inner wrapper scrolls 40px, the slot moves but the publisher cannot discover it through Element.children, which never enters the shadow root. Even a synchronous refresh for keyboard navigation reports the Panel's old position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slot discovery walks only the light DOM
- confidence: sure

## Document scrolling leaves fixed descendants of a flow root at stale coordinates
- where: src/react/focus/usePublishGeometry.ts:157 (usePublishGeometry)
- scenario: A CSS-flow Zone contains a fixed-position focusable panel such as a viewport utility tray. On page scroll the event target is the document, which is neither an element ancestor in the collected set nor a descendant of the shell. The frame refresh publishes only the root. The flow child's screen rect stays fixed while its document coordinates should increase by the page scroll delta, so useGeometrySource keeps reporting its old coordinates until a separate flow refresh runs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: page scroll excluded from descendant refresh
- confidence: sure

## A measured flow grid is constrained to its first grid track
- where: src/react/measure.tsx:63 (MeasuredContent)
- scenario: Give a flow Zone a two-column grid with gridTemplateColumns: '1fr 1fr' and height-by-content sizing under a placed parent. At a pane width of 400px, the Zone's grid now has one auto-placed item, the measurement wrapper. It occupies the first 200px track. The wrapper inherits the two-column template and lays out both real children in its 200px box, giving each about 100px instead of 200px. Text wraps sooner and the parent receives a height for that narrower layout.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the measurement grid also participates as a single item in the original grid
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/placement-hosts.ts

<!-- done: 5 findings, files read: 5 -->
