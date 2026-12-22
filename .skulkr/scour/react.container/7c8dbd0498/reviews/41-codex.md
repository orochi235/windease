## Keyboard bury never records the armed victim's identity
- where: src/react/AffordanceHandle.tsx:341 (AffordanceHandle.advanceBury)
- scenario: Focus a strip seam with overshoot hide or destroy, then press the arrow toward a pane's floor until the confirmation threshold is reached. The gesture offers the victim, but the keyboard arm is never recorded because the pointer ref object is always truthy. The layout effect then rejects the arm, and Enter cannot confirm the bury. The keyboard path should record the victim when no pointer session is active.
- evidence: read
- severity: medium
- size: line
- cause: tests the ref instead of its current value
- confidence: sure

## A held seam survives replacement of its strategy installation
- where: src/react/AffordanceHandle.tsx:92 (samePress)
- scenario: While dragging a strip seam, an app switches the parent to grid and back to strip in one store transaction. The final layout can show the same handle ID, kind and panes. The old press still passes both the render-time and live checks, so subsequent movement applies old gesture offsets and bury capture to the replacement strategy. Each setStrategy changes the installation even when the final strategy ID matches, so this press should end.
- evidence: read
- severity: low
- size: function
- cause: compares strategy names instead of installation identity
- confidence: sure

## Overlay-only containers silently omit pane-owned affordances
- where: src/react/Container.tsx:890 (StoreContainer)
- scenario: Use Container with a desktop strategy, affordances enabled, and an overlay drawing the windows from placements. Omit the optional chrome prop because the overlay draws them all. Layout still supplies the move, resize and window-control affordances, but renderedPlacements is empty and presetAffordances removes every affordance owned by a pane before the renderer sees it. This also affects a custom affordances callback. The overlay-only host should receive the affordances for the placed windows.
- evidence: read
- severity: medium
- size: function
- cause: treats absent built-in chrome as absent pane rendering
- confidence: sure

## A declarative Container keeps its panes visible after its parent is hidden
- where: src/react/Container.tsx:319 (DeclarativeContainer)
- scenario: Register and show a container in the store, then render its children as Panels under the JSX-children form of Container. Calling store.hideNode(parentId) leaves the child lifecycles visible. The declarative host never reads the parent's lifecycle to conceal its subtree, so its panels remain visible and interactive. The store-driven form of Container hides the host for the same parent transition.
- evidence: read
- severity: medium
- size: function
- cause: declarative host ignores parent lifecycle
- confidence: sure

## A declarative Container drops the declared sibling order
- where: src/react/Container.tsx:327 (DeclarativeContainer)
- scenario: Mount keyed Panels A and B under a top-level declarative Container and then reverse their JSX order. The browser moves the panes to B, A. The Panels report to the default no-op child registry because the Container supplies only ParentScope and LayoutScope. The store keeps A, B, and an explicit Panel order value is likewise never reconciled. Sibling order for this JSX host should reconcile with the store as it does under a Zone.
- evidence: read
- severity: medium
- size: design
- cause: no child registry or order reconciliation in declarative host
- confidence: sure

## Declarative flow panes have no geometry for directional focus
- where: src/react/Container.tsx:319 (DeclarativeContainer)
- scenario: Under GeometryProvider and FocusProvider, use a declarative Container with two focusable Panels side by side in a flex row and focus the left Panel. The wrapper publishes flow paint depth but never measures or registers its children. The member Panels cannot publish their own rects as roots, so directional focus has no source rect and ArrowRight cannot select the adjacent Panel. The store-driven flow path publishes the same CSS geometry through useFlowGeometry.
- evidence: read
- severity: medium
- size: function
- cause: declarative flow host omits geometry publication
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
