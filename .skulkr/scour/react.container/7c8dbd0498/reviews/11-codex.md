## Reordering JSX siblings can put a memoized child in the wrong store slot
- where: src/react/ParentContext.tsx:64 (useChildRegistry)
- scenario: Render a default-sorted Zone with a memoized Panel A followed by a plain Panel B. Re-render a parent that passes the Zone fresh children in the same order, with A's props and consumed contexts stable so A bails out and B renders → snapshot puts newly observed B ahead of A, and PresetShell reconciles the store to B,A despite JSX still ordering them A,B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations are treated as an ordered prefix
- confidence: likely

## A destroy seam can remove a pane after a resize lock disables the seam
- where: src/react/AffordanceHandle.tsx:105 (AffordanceHandle)
- scenario: Arm a strip seam configured with resizeMode 'neighbor' and overshoot 'destroy'. In a store with notifyMs batching, set lock.resize on either affected pane and release before React receives the new layout → the host refuses any final resize sample, but the handle can still unregister the armed pane. The truth-side resize lock should disable the same seam for both resize and bury.
- evidence: read
- severity: medium
- size: line
- cause: bury permission omits the affected panes' resize locks
- confidence: sure

## An inline chrome callback remounts every pane on a host re-render
- where: src/react/NodeRenderer.tsx:73 (NodeRenderer)
- scenario: Pass chrome={({ node }) => <Editor id={node.id} />} to Container, edit a field in Editor, then update unrelated state in the component that supplies chrome → the fresh callback becomes a different React component type, replacing the editor and losing local state, focus, and uncontrolled input. The public callback form previously kept the returned Editor mounted for the same node.
- evidence: read
- severity: medium
- size: design
- cause: callback identity is used as the rendered component type
- confidence: sure

## Root carries stateful chrome across replacement document stores with matching IDs
- where: src/react/NodeRenderer.tsx:99 (RootList)
- scenario: Render Root for two open documents in turn, both with a node ID 'editor' and the same ChromeHandler component. An editor's local draft or uncontrolled input in the first document survives the switch and appears in the second document → replacing a document store should mount that document's chrome even when its IDs match.
- evidence: read
- severity: medium
- size: function
- cause: subtree reconciliation keys only on node IDs across stores
- confidence: sure

## A directly mounted Container keeps rendering and accepting drops after its node is hidden
- where: src/react/Container.tsx:522 (StoreContainer)
- scenario: Mount a store-driven Container directly for a visible root containing visible panels, then call store.hideNode(root) while keeping the Container mounted → the root still has its container capability, its children keep their own visible lifecycle, and StoreContainer keeps rendering them and registering the root as a drop target. Hiding the root should hide its subtree and remove its interactive target.
- evidence: read
- severity: medium
- size: function
- cause: root lifecycle is absent from the rendering and target gates
- confidence: sure

## Switching between flow and placed layout remounts pane chrome
- where: src/react/Container.tsx:550 (StoreContainer)
- scenario: Mount a visible panel with an uncontrolled input in a Container whose root has hints.render set to 'flow', then clear that hint to enable its registered strategy → the same keyed pane changes from a direct NodeRenderer child to MeasuredContent wrapping NodeRenderer, so the input loses its value and focus. The pane still exists and is placed in both modes.
- evidence: read
- severity: medium
- size: function
- cause: flow and placed branches give chrome different ancestor component types
- confidence: sure

## Unfitted Container inserts a DOM ancestor that breaks existing direct-child CSS
- where: src/react/Container.tsx:463 (StoreContainer)
- scenario: Style an unfitted Container with a selector such as .dashboard > .dashboard-grid, where dashboard-grid is the Container className → the added display: contents frame leaves layout boxes transparent but breaks the selector, dropping the grid's styles after upgrade. The documented wrapper migration covers Zone child wrappers rather than this new Container ancestor.
- evidence: read
- severity: medium
- size: design
- cause: the fit frame is always a DOM element
- confidence: sure

## The split shade stays at stale geometry when CSS moves a flow pane
- where: src/react/Container.tsx:319 (FlowSplitPreview)
- scenario: With a fixed-viewport flow Container and an active split preview, leave the pointer still while a CSS grid track animates or a media query changes the onto-pane's size. The split shade retains the last measured rect until a React commit, even though the pane has moved or resized. It should track the pane's current half throughout the hover.
- evidence: read
- severity: low
- size: function
- cause: DOM geometry is sampled only on React commits
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 8 findings, files read: 6 -->
