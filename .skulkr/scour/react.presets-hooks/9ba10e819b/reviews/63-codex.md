## Geometry keeps stale coordinates when a sidebar moves a view without resizing it
- where: src/react/focus/usePublishGeometry.ts:231 (usePublishGeometry)
- scenario: Put a fixed-width zone beside a resizable sidebar in a flex row, and change the sidebar width through its own component. The zone and its panes move horizontally at the same size. The observer watches the zone subtree and ancestor attributes, so the sibling's change does not schedule a refresh. The geometry source still returns the old positions until another refresh trigger runs.
- evidence: read
- severity: medium
- size: design
- cause: refresh subscriptions miss position-only changes caused by sibling layout
- confidence: sure

## CSS sticky placements mix measured coordinates with a projected transition offset
- where: src/react/focus/usePublishGeometry.ts:456 (usePublishGeometry)
- scenario: A placed nested container is animating vertically to a new parent placement and contains a top-sticky child slot. The parent publishes the destination Y, while the nested publisher reads the current sticky slot Y directly from its DOM box. It then adds the destination-minus-current slot correction to that already measured Y. The sticky child is published at a different page Y from its actual sticky position, even though the same code deliberately follows the DOM for that axis.
- evidence: read
- severity: medium
- size: function
- cause: measured sticky axes use the projected page offset
- confidence: sure

## An exclusions-only duplicate can take geometry away from the view drawing the panes
- where: src/react/focus/usePublishGeometry.ts:334 (usePublishGeometry)
- scenario: Mount a rendered Container and a separate visible Zone for the same store root. The Container renders the root's children with chrome, while the Zone has no JSX child registrations or imperative renderer and lists those children as undrawn. When the Zone first publishes, its nonempty unplaced list qualifies it as newly drawn, so it can take ownership from the Container, clear the visible view's rects on refresh, and make its panes ineligible for keyboard navigation.
- evidence: read
- severity: medium
- size: function
- cause: exclusions count as evidence of a drawn view
- confidence: sure

## Nested views sharing an owner can publish conflicting placement eligibility
- where: src/react/focus/usePublishGeometry.ts:372 (usePublishGeometry)
- scenario: A Zone provides a root shell and delegates rendering the same root's children to a nested Container with chrome. The Zone treats a store-created child without JSX registration as undrawn, while the Container places it. Both can publish under the inherited owner. The Zone's layout effect runs after the nested Container's effect and publishes the child's exclusion while leaving its rect in the registry. A geometry reader can get a rect and isPlaced false for the same displayed pane. The next parent-first refresh can switch which view's exclusion list wins.
- evidence: read
- severity: medium
- size: design
- cause: shared ownership does not arbitrate exclusion writes
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/node-registration-key.ts
src/react/placement-hosts.ts

<!-- done: 4 findings, files read: 6 -->
