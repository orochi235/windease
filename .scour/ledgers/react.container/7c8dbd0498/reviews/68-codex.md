## A controlled resize loses its completion report when the handle unmounts
- where: src/react/AffordanceHandle.tsx:927 (AffordanceHandle)
- scenario: Resize a controlled pane whose onPlacementChange applies the new size after pointerup. Turn off the container's affordances while leaving the pane and its placement control mounted. The handle cleanup drops the pending answer subscription, so the accepted size produces no seam.resized report when it reaches the store. The documented delayed-report contract still applies to that completed resize.
- evidence: read
- severity: medium
- size: design
- cause: completion tracking tied to handle lifetime
- confidence: sure

## A new press drops the preceding resize's report even if it makes no offer
- where: src/react/AffordanceHandle.tsx:890 (AffordanceHandle.onPointerDown)
- scenario: Resize a controlled pane and release. Before the deferred onPlacementChange update lands, press and release the same gutter without moving it. The second press releases the first gesture's answer tracking even though it offers no replacement size. When the owner applies the first size, the store emits no seam.resized for it.
- evidence: read
- severity: medium
- size: function
- cause: pending answers released before a superseding write
- confidence: sure

## Moving the first pane away can erase the resize report for panes that stay
- where: src/react/AffordanceHandle.tsx:149 (emitResize)
- scenario: Drag a strip gutter so that two previously auto-sized panes acquire explicit widths. Before release, move the first pane in the affordance's affects list into another container. The report correctly excludes that pane, but captureSeam now reads the destination's row. The changed pane still in the original row is missing from that capture, so its missing width compares equal to its original auto width and the report omits it. Only the departed pane should be excluded.
- evidence: read
- severity: medium
- fix: src/layout/seam-bury.ts
- size: function
- cause: report snapshot derives its parent from a departed pane
- confidence: sure

## A shadow root attached after registration can leave pane visibility and order stale
- where: src/react/ParentContext.tsx:336 (useChildRegistry.bind)
- scenario: A defined custom element wraps panes inside a Zone and waits for asynchronous initialization before attaching an open shadow root. Its new slots reverse the two panes or leave one undistributed. The registry already observed the light tree and skipped the wrapper's upgrade watch because the element was defined. Attaching the root does not mutate the light tree and the new root has no slotchange listener. Until an unrelated refresh, the store retains the old order and drawsHere can still claim a pane the browser no longer draws.
- evidence: read
- severity: low
- fix: src/react/custom-element-upgrades.ts
- size: design
- cause: shadow observation depends on a preexisting root or a later custom-element upgrade
- confidence: sure

## Abandoned renders can retain pane IDs for the life of a child registry
- where: src/react/ParentContext.tsx:273 (useChildRegistry.observe)
- scenario: A descendant of a mounted Zone starts a transition for a new document ID and renders its Panel before a sibling suspends. Supersede the transition with another document before it commits. The abandoned panel adds its ID to observed during render and never runs the effect that would forget it. Repeat this under a descendant Suspense boundary without rerendering the enclosing Zone, and the registry holds all abandoned IDs until the Zone happens to reset or snapshot it.
- evidence: read
- severity: low
- fix: src/react/useNodeBinding.ts
- size: design
- cause: render-time observations have no abandoned-render cleanup
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 5 findings, files read: 6 -->
