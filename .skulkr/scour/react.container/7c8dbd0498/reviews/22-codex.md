## A keyed JSX reorder is lost when the pane components are memoized
- where: src/react/ParentContext.tsx:63 (useChildRegistry.snapshot)
- scenario: A Zone renders keyed memoized pane components A and B with unchanged props and no explicit order values. The caller swaps the JSX to B, A. The Zone clears its observations and React can move both keyed elements without calling their component bodies. The registry then reuses the committed A, B sequence and reconciliation keeps the original store order, even though the new JSX declares B, A.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: sibling position inferred from component render execution
- confidence: sure

## A flow drop can use a raised pane's paint rank as its insertion slot
- where: src/react/Container.tsx:469 (StoreContainer)
- scenario: In a CSS-flow Container with click raise and reorder enabled, raise A in a row drawn A, B, C. The DOM stays A, B, C while the store becomes B, C, A. Drop C just before A. The hit test sees the leading seam before A but maps it into the remaining store order B, A as index 1. C is already at index 1, so the visible reorder does nothing.
- evidence: read
- severity: medium
- fix: src/react/dnd/useDropIntentTarget.ts
- size: design
- cause: flow slots and store paint order use different index spaces
- confidence: sure

## A child inserted into the middle of a raised flow container draws at the end
- where: src/react/Container.tsx:613 (StoreContainer)
- scenario: Render a flow Container with raise enabled and children A and C, then move B across from another container at index 1. The store orders A, B, C. The flow slot map keeps A and C and appends every newly seen id, drawing A, C, B. The same insertion works with raise disabled.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: new flow slots are always appended
- confidence: sure

## An already armed seam can bury a pane after its resize floor moves away
- where: src/react/AffordanceHandle.tsx:135 (AffordanceHandle gesture commit)
- scenario: Use a horizontal strip with neighbor resizing and destroy overshoot. Arm the seam against the right pane's minimum with the keyboard. While the seam keeps focus, lower that pane's minimum through a host update so the current seam position has room to travel again. The seam retains its armed state across the updated bounds. Enter still destroys the pane because commit checks the victim and locks but never checks whether the seam is still at that endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: armed state survives changes to the seam's endpoint
- confidence: sure

## Switching layout mode remounts the container overlay
- where: src/react/Container.tsx:591 (StoreContainer)
- scenario: Render a function overlay that returns a component with an editable label, then switch the same container between placed and CSS-flow modes via its render hint. The flow fragment has two sibling slots before the overlay and the placed fragment has three. Without a fixed key or a shared slot, React remounts the overlay and clears the label and any focused control.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlay occupies a different unkeyed sibling slot in each mode
- confidence: sure

## Swapping hook-using chrome handlers in the same slot shares their hook state
- where: src/react/NodeRenderer.tsx:82 (NodeRenderer)
- scenario: Start with a visible panel whose panel handler uses one state hook, then change the chrome map's panel handler to a different named component with two state hooks. Both handlers are valid ChromeHandlers, and the repository tests hook-using chrome. Since the key uses the same node and kind, React reuses ChromeSlot, calls the new handler in the old hook list, and throws for rendering more hooks than before.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dispatch key conflates distinct hook-owning callbacks
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
