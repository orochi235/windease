## Replacing chrome for the same kind can crash hook-using chrome
- where: src/react/NodeRenderer.tsx:51 (ChromeSlot)
- scenario: A mounted Root switches its `panel` chrome from a handler using one state hook to a handler using two state hooks when the user enters edit mode. Both resolve to `kind:panel`, so ChromeSlot runs the second handler against the first handler's hook list and React throws. Switching the handler should render the new chrome with its own hooks.
- evidence: read
- severity: medium
- size: design
- cause: hook state belongs to the slot key rather than the handler
- confidence: sure

## A rerendering child jumps ahead of memoized siblings in store order
- where: src/react/ParentContext.tsx:63 (useChildRegistry.snapshot)
- scenario: A Zone renders A followed by B with no explicit `order`, through a stable LayoutScope supplied by the host. A is memoized with unchanged props. Rerender the Zone with an updated title on B. After `reset`, only B calls `observe`. `snapshot` puts B first and appends A from the committed entries, so the Zone writes `[B, A]` even though the JSX order stayed `[A, B]`.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: partial render observations are treated as a complete ordering prefix
- confidence: sure

## Inline overlay callbacks remount their subtree on parent rerenders
- where: src/react/Container.tsx:541 (StoreContainer)
- scenario: Use the documented `overlay={(layout) => <Switcher layout={layout} />}` form with a focused button or local state in Switcher. When the component declaring Container rerenders, `createElement` uses the new callback as a new component type and remounts Switcher, losing focus and state. The overlay should receive updated inputs and preserve the returned Switcher.
- evidence: read
- severity: medium
- size: function
- cause: renderer callback identity is used as the React element type
- confidence: sure

## An armed seam can destroy a pane that has moved to another container
- where: src/react/AffordanceHandle.tsx:123 (AffordanceHandle bury commit)
- scenario: Arm a strip seam with `overshoot: 'destroy'`, then move the armed pane to another container through the store while the old seam is still published. A host using throttled publication can leave that old affordance mounted through pointer release. The commit checks that the node exists and is unlocked, then unregisters it from its new container. A seam should abandon the bury when its victim leaves the seam's container in store truth.
- evidence: read
- severity: medium
- size: line
- cause: bury validation omits current parent membership
- confidence: sure

## Arrow keys move an end-aligned grid seam in the opposite direction to a drag
- where: src/react/AffordanceHandle.tsx:403 (AffordanceHandle onKeyDown)
- scenario: In a grid with plenty of spare width, `justify: 'end'`, and two fixed columns, focus the seam between them and press Right. The delta-only event increases the second column's width, shifting the seam left. Dragging the same seam to the right shrinks that column and shifts the seam right because the reducer converts absolute pointer travel. The arrow should move the focused separator in its indicated direction.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/layout/grid/seams.ts, src/layout-types.ts
- size: design
- cause: keyboard direction and extent delta share one payload without a directional mapping
- confidence: sure

## A pane with no matching chrome becomes an empty keyboard focus target
- where: src/react/Container.tsx:620 (StoreContainer)
- scenario: Give Container a chrome map containing only `editor`, with no default, and place a focusable `preview` node ahead of the editor. NodeRenderer returns null for the unmatched kind, but Container still mounts its labeled `data-node` wrapper and publishes its rect. FocusProvider can choose the empty pane as the tab entry or arrow destination. An unmatched node should render nothing and offer no focus target, as the ChromeMap contract says.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/NodeRenderer.tsx
- size: function
- cause: pane wrappers and geometry ignore chrome resolution
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
