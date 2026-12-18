## A nested renderer can publish a pane's rectangle while its enclosing renderer marks the pane unplaced
- where: src/react/focus/usePublishGeometry.ts:372 (usePublishGeometry)
- scenario: Mount a grid Zone containing a Container for the same zone ID, and use that Container's chrome to render an imperatively registered child. The Zone has no JSX registry entry or renderImperative callback for the child, so ZoneShell puts it in undrawn. The nested Container publishes the child's placed rect. Both publishers share one owner, and the Zone's subsequent publication replaces the Container's exclusions with the Zone's undrawn list. useGeometrySource().isPlaced(child) returns false while the child is visibly placed.
- evidence: read
- severity: medium
- fix: src/react/focus/useGeometrySource.ts, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: shared owner authorizes conflicting exclusion writes
- confidence: sure

## A duplicate renderer that only reports exclusions can displace a view with visible children
- where: src/react/focus/usePublishGeometry.ts:334 (usePublishGeometry)
- scenario: Mount a stack Container with chrome that draws the active tab, then mount a layout-only Container for the same stack ID with no chrome. The layout-only view has no rendered placements, but the stack still returns its inactive tab in unplaced. The second view qualifies as newly drawn and takes ownership, then the first withdraws the active tab's rect on refresh. The GeometrySource loses the rectangle for the only visible tab.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership treats exclusion-only layout as drawn children
- confidence: sure

## Focus geometry can stay at an intermediate position after a CSS transform transition
- where: src/react/focus/usePublishGeometry.ts:227 (usePublishGeometry)
- scenario: Give a wrapper around a placed root a CSS transition on transform. Toggle a class that translates the wrapper 200px without changing its layout size. The ancestor attribute observer schedules one frame, which measures near the start of the transition. The remaining movement changes neither attributes nor ResizeObserver sizes, and there is no transition-end refresh. A consumer reading useGeometrySource().rectOf after the transition still gets the intermediate position until an unrelated refresh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: transform transitions have no completion invalidation
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 3 findings, files read: 6 -->
