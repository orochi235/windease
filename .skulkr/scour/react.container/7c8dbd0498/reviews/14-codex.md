## Memoized declarative children lose their JSX sibling position during order reconciliation
- where: src/react/ParentContext.tsx:63 (useChildRegistry.snapshot)
- scenario: Promote a mounted Panel with store.ensureContainer and then render memoized child Panel A followed by child Panel B, both without order props. The promoted shell uses the stable NO_LAYOUT scope when it has no container prop. Re-render with only B's props changed. The shell clears observations, A bails out, and B observes itself. The snapshot emits B first and appends A from the committed map, so the store reorders to B,A while JSX still says A,B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations treated as a complete sibling order
- confidence: sure

## Switching chrome handlers for the same kind shares incompatible hook state
- where: src/react/NodeRenderer.tsx:82 (NodeRenderer)
- scenario: Render a panel using a ChromeMap whose panel handler uses one useState, then switch the map to an editor-mode panel handler that uses two. The new handler runs inside the same ChromeSlot keyed by "kind:panel", so React throws for rendering more hooks. A replacement handler with the same hook count can instead inherit the old handler's state. Each handler is valid on its own.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: handler identity and callback slot identity are conflated
- confidence: sure

## Inline overlay callbacks remount their returned UI on a parent render
- where: src/react/Container.tsx:541 (StoreContainer)
- scenario: Pass overlay={(layout) => <Switcher layout={layout} />} as in the README and put a focused input or local selection state in Switcher. When the parent rerenders, the fresh callback becomes a new React component type, so Switcher loses focus and local state even though it still occupies the same overlay slot.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: render callback used as the element type
- confidence: sure

## A stale seam can bury a pane after it moves to another container
- where: src/react/AffordanceHandle.tsx:118 (AffordanceHandle commit)
- scenario: Arm a strip seam against a pane, then have the app move the pane to another container before pointer release or Enter while React still displays the old seam, for example during a throttled publication. The old affordance still names the victim. The handler sees that the node exists and that the old parent permits arrangement, then hides or deletes the moved pane in its new parent. The release should cancel once the pane has left the seam's container.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: live victim existence checked without live membership
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
