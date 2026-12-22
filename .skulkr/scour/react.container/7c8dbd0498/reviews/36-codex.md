## A flow split shade paints over later overlapping panes at the same depth
- where: src/react/Container.tsx:760 (StoreContainer)
- scenario: In a flow container with default ranks, use CSS grid overlap or negative margins so the later pane covers part of the earlier pane. Drag over the exposed part of the earlier pane to preview a split whose shaded half extends under the later pane. The shade has depth 0 and is appended after every pane, so it covers the later pane too. It should paint directly above the pane receiving the split and below panes in front of it, as the placed branch does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flow shade is appended outside the target pane's sibling slot
- confidence: sure

## A suspended render can shift the pointer coordinates of a still-visible resize handle
- where: src/react/AffordanceHandle.tsx:628 (AffordanceHandle)
- scenario: During a drag, start a transition that changes `affordanceHitPad` and suspends in a later sibling, such as the container overlay. The already-rendered handle has its old hit box, and the window listener still invokes the last committed move handler. That handler reads the new padding from refs written during the suspended render. A point-based seam or window resize then receives a shifted pointer even though the handle's visible geometry has not changed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: render-time ref writes mix pending padding with committed geometry
- confidence: sure

## A held resize survives replacement of its strategy installation
- where: src/react/AffordanceHandle.tsx:103 (samePress)
- scenario: Start dragging a strip seam, then reconfigure the parent through another strategy and back to strip in one `store.transact` while keeping the same panes. The published seam has the same ID, kind and participants after the transaction. The original press therefore keeps sending deltas, and a hide gesture can carry restoration data from before the strategy was replaced. Replacing the installation should invalidate the press, even when the final strategy ID is the same.
- evidence: read
- severity: low
- fix:
- size: function
- cause: strategy ID is used as installation identity
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 3 findings, files read: 6 -->
