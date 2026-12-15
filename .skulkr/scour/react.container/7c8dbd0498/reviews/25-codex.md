## A child prepended before memoized siblings is appended to the declared order
- where: src/react/ParentContext.tsx:90 (useChildRegistry)
- scenario: A Zone renders two keyed memoized Panels, A and B, inside a LayoutScope with a stable flow value. Its next JSX prepends a new Panel C with no explicit order, while A and B keep the same props and context and skip rendering. The registry sees only C after reset. With no observed existing child, snapshot appends C to the retained A,B slots, so the Zone reconciles A,B,C instead of C,A,B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: JSX position inferred from which children rendered
- confidence: sure

## Reordering JSX in a stateful child list leaves the store order stale
- where: src/react/ParentContext.tsx:52 (useChildRegistry)
- scenario: A placed Zone renders a child component that owns a list of two keyed Panels A and B in local state. A button inside that component reverses the JSX list without changing either panel's order prop. The Zone shell does not render, observe adds the same IDs to the existing Set without changing their positions, and report skips both unchanged entries. The strip keeps laying out A,B after the list has committed B,A.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: order reports track order props and parent renders only
- confidence: sure

## Dropping a raised flow pane at the end can leave it at the beginning
- where: src/react/Container.tsx:607 (StoreContainer)
- scenario: In a flow Container with reorder:true and raise:'click', click A in a row A,B,C. The store becomes B,C,A and the visible slots correctly stay A,B,C. Drag A past C. The drawn seam maps to the last store index, which A already holds, so the store emits no reorder and the displayed slots stay A,B,C. The drop should move A to the end.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: flow slots and depth share one drop index
- confidence: sure

## Incoming panes ignore their insertion slot in a raising flow Container
- where: src/react/Container.tsx:613 (StoreContainer)
- scenario: A flow Container with raise:'click' shows A and B. Drop external pane C at the leading seam, or call store.moveNode(C, parentId, 0). The committed store order becomes C,A,B. The slot map retains A,B and appends new IDs, so it displays A,B,C while giving C the lowest depth. Only a raise should preserve old slots, and an arrival at index 0 should take the leading slot.
- evidence: read
- severity: medium
- size: function
- cause: new membership always appends to cached DOM slots
- confidence: sure

## Replacing a chrome handler for the same kind can break hook order
- where: src/react/NodeRenderer.tsx:82 (NodeRenderer)
- scenario: A host switches between compact and expanded chrome maps for one visible panel, with each map's panel handler using hooks as supported by ChromeSlot. The compact handler calls one useState and the expanded handler calls two. The key contains the node id and the unchanged kind key, so React executes the expanded handler on the same hook slot and throws. The replacement handler needs its own hook state.
- evidence: read
- severity: medium
- size: design
- cause: hook ownership follows the map key across handler changes
- confidence: sure

## A zoomed-out scroll frame crops panes when the container has an authored margin
- where: src/react/Container.tsx:502 (StoreContainer)
- scenario: Render a placed Container with a 400px viewport, scrollRef, view scale 0.5 and style marginLeft:20. The frame is 200px wide because its width includes only the generated overflow margin. The absolutely positioned box receives the authored 20px margin, painting from x=20 through x=220 in a frame clipped at x=200. The last 20 screen pixels cannot be revealed by scrolling.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts
- size: function
- cause: scroll footprint and positioned box use different margins
- confidence: sure

## A quick pointer release can undercount travel past a seam clamp
- where: src/react/AffordanceHandle.tsx:249 (AffordanceHandle)
- scenario: A neighbor seam has 10px of rightward travel left and a 24px bury threshold. A pointermove uses 8px of that travel and the user moves 29px farther before releasing. If React has not committed the move's layout before pointerup, release dispatches the final delta against current store sizes, but advanceBury still subtracts the 10px from the last render instead of the 2px left before the final delta. It records 19px of overshoot, leaving the pane visible even though the pointer went 27px past the clamp.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/container-host/strategy-calls.ts
- size: design
- cause: dispatch and overshoot use different layout snapshots
- confidence: likely

## A CSS-stacked flow pane can cover its own split preview
- where: src/react/Container.tsx:662 (StoreContainer)
- scenario: In a flow Container without raise configured, style the pane wrappers with position:relative and z-index:2. A split hover is accepted, but FlowSplitPreview gets depth 0 because rank is absent. The later preview sits under an opaque target pane and the user sees no split shade. The shade should paint at its target pane's stacking depth.
- evidence: read
- severity: low
- size: function
- cause: split preview depth ignores authored flow stacking
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 8 findings, files read: 6 -->
