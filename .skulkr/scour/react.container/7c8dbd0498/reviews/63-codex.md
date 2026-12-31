## A late shadow-root attachment leaves pane visibility and order stale
- where: src/react/ParentContext.tsx:348 (useChildRegistry.bind)
- scenario: Render two panels as light-DOM children of an initially undefined custom element inside a zone, then load the web component that upgrades it and attaches an open shadow root. If the root assigns the panels to slots in reverse order or supplies a slot for only one, the registry keeps the old order and still counts both as drawn. Attaching and populating the new shadow root produces no child-list mutation on the observed light DOM, and its slotchange events do not cross the shadow boundary. The registry only subscribes to roots it has already discovered, so the zone stays stale until an unrelated update rescans the shells.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: shadow-root discovery depends on mutations in already observed trees
- confidence: sure

## A throttled strip can reach its floor without counting the push past it
- where: src/react/AffordanceHandle.tsx:555 (AffordanceHandle.advanceBury)
- scenario: Use a neighbor-resize strip with overshoot enabled, a 24px bury threshold, 20px of remaining travel, and Store throttle notifyMs of 100. Move 20px to the floor, then move another 30px and release before publication. The second move uses the old 20px of remaining travel, counts only 10px of overshoot, and leaves the pane visible. The ruled-out React scheduling explanation applies to published geometry, but compute.ts lays out store.published while dispatch clamps against store.truth. Separate browser input tasks can see the same bounds throughout the notification window even when every React commit completes on time.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: design
- cause: bury tracking uses published bounds while resize dispatch uses live bounds
- confidence: sure

## A lost resize keyup can suppress later resize reports
- where: src/react/AffordanceHandle.tsx:985 (AffordanceHandle.onKeyUp)
- scenario: Hold an arrow key on a focused seam, switch to another application, and release the key there. If the browser blurs the window while retaining focus on the seam, the seam receives neither keyup nor element blur. On returning, press and release the opposite arrow. The stale first arrow stays in stepKeys, so the later keyup does not emit seam.resized and a listener saving the sizes misses the change until focus leaves the seam or the first arrow is pressed again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard resize tracks element blur and keyup without handling window focus loss
- confidence: likely

## Turning off overshoot leaves a held seam visibly armed
- where: src/react/AffordanceHandle.tsx:555 (AffordanceHandle.advanceBury)
- scenario: Drag a neighbor seam past its bury threshold, then have the app remove overshoot from the strip config while the pointer remains down. The seam and its panes keep the same identities. samePress allows the new missing bury action, the layout effect skips keyboard revalidation during pointer presses, and subsequent pointer moves return early from advanceBury without withdrawing the offer. The seam and pane continue to display the armed marker even though releasing cannot bury the pane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a missing bury rule stops tracking without disarming the active pointer gesture
- confidence: sure

## A visible portal in a separate store inherits a hidden workspace root's geometry suppression
- where: src/react/ParentContext.tsx:134 (DetachedScope)
- scenario: A workspace root renders an inspector through a React portal to document.body. The inspector uses a separate Provider and its own FocusProvider with side-by-side panels. Zoom another root in the outer workspace. The inspector stays visible because its DOM is outside the hidden root, but its layout and flow hooks stop publishing rects because GeometryConcealed survives the store boundary. Directional navigation in the visible inspector then has no pane rects.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/focus/useGeometrySource.ts
- size: design
- cause: workspace concealment crosses the store boundary through React context
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
