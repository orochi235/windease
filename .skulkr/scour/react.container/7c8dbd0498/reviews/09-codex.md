## A clipped stepped gutter jumps on its first pointer move
- where: src/react/AffordanceHandle.tsx:222 (AffordanceHandle.onPointerDown)
- scenario: In a horizontally scrolling strip with `step` and a sticky leading pane, a visible seam just beyond the pane can have only the leading side of its padded hit target clipped. Grab it there and move slightly. The grab offset is measured from the center of the clipped hit target, but the strip subtracts that offset to recover the center of the strategy's seam. The mismatch is treated as drag travel and can change which step the seam snaps to.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: grab offset uses the hit-box center instead of the strategy rect center
- confidence: sure

## Changing fit mode remounts every pane and overlay in the container
- where: src/react/Container.tsx:462 (StoreContainer)
- scenario: Toggle `fit` between unset and `'contain'` on a fixed-viewport container to switch between actual size and fit to window. The root changes between LayoutScope and a div containing LayoutScope, so child chrome and overlays unmount and mount again. A pane with an uncontrolled input loses its value and focus when only the presentation scale was meant to change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optional fit frame changes the React ancestor tree
- confidence: sure

## Fallback JSX ordering moves memoized siblings even when their positions stayed the same
- where: src/react/ParentContext.tsx:59 (useChildRegistry.snapshot)
- scenario: Render memoized Panel A, then Panel B, inside a Zone without a custom sort. Re-render the Zone and change only B's title. The Zone resets observations and B observes itself. The snapshot yields B followed by the memoized A, although A still precedes B in JSX. The default order reconciliation can move B ahead of A in the store and on screen.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations are sorted ahead of retained sibling entries
- confidence: sure

## A seam can destroy a pane after its container is locked
- where: src/react/AffordanceHandle.tsx:101 (AffordanceHandle gesture commit)
- scenario: Arm a strip seam configured with `overshoot: 'destroy'`. An app's pointerup capture handler sets `lock.arrange` on the strip before the handle's pointerup runs. The handle is still mounted for that event. Normal affordance dispatch already refuses the lock in store truth, but release calls `commitBury` directly and destroys the pane while the container is locked. The destroy path likewise skips a newly applied resize lock on an affected pane.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/container-host/strategy-calls.ts
- size: design
- cause: release bypasses live affordance permission checks
- confidence: sure

## Hook-using chrome can crash when a node changes visibility
- where: src/react/NodeRenderer.tsx:74 (NodeRenderer)
- scenario: Pass a function component with a `useState` hook as `chrome`. It satisfies ChromeHandler. In a store-driven Root, show a node that was hidden, or hide a currently visible node. The renderer calls the handler inline only for the visible render, so its hooks get attached to NodeRenderer and the visibility change produces a hook-count error. A change to a different kind handler with a different hook sequence has the same problem.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the chrome handler runs inside NodeRenderer's hook scope
- confidence: sure

## Declarative Container panes are absent from keyboard navigation geometry
- where: src/react/Container.tsx:289 (DeclarativeContainer)
- scenario: Under FocusProvider, render a registered parent with a declarative Container and two Panel children arranged in a CSS row. Their geometry is never published, so FocusProvider cannot select either pane as its initial tab stop or navigate between them by position. The same CSS row rendered through the store-driven flow branch publishes its geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the declarative flow branch never measures its panes
- confidence: sure

## Raising a grid pane can make the next drop insert at the wrong seam
- where: src/react/Container.tsx:578 (StoreContainer)
- scenario: Render three visible panes A, B, C in a single-column grid with `raise: 'click'`. Clicking A makes the layout order B, C, A while the DOM remains A, B, C. Drag another pane between B and C. The default midpoint scan encounters A's bottom-row midpoint first and returns the seam before A, so the new pane goes after C instead of between B and C.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: function
- cause: stable DOM order is passed to a midpoint scan that needs layout order
- confidence: sure

## A stable Zone retains IDs of removed children until its own next render
- where: src/react/ParentContext.tsx:56 (useChildRegistry.forget)
- scenario: Put a stateful list of Panels under a Zone and have the list page through records with unique IDs while the Zone stays mounted and does not re-render. Each Panel adds its ID to `observed`, but unmount removes it only from `entries`. The observation set grows with every record visited, even if only one page remains mounted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unmount leaves the render observation in the registry
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 8 findings, files read: 6 -->
