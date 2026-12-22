## A held resize can continue against a replacement strategy registered under the same ID
- where: src/react/AffordanceHandle.tsx:92 (samePress)
- scenario: Hold a seam while the app updates StrategyRegistryProvider to replace a configured strategy with a different implementation under the same key. Both implementations expose the same seam ID, kind, and participants. The existing press survives the host replacement and dispatches into the new strategy with the previous grab offset, snap origin, and captured sizes. A press should end when its strategy binding changes.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/useContainerLayout.ts
- size: design
- cause: press identity uses the strategy name alone
- confidence: sure

## A keyboard move announces unchanged coordinates when a window is already at its clamp
- where: src/react/AffordanceHandle.tsx:546 (AffordanceHandle.onKeyDown)
- scenario: Focus a desktop title-band handle at the left clamp and press Left before any successful keyboard move. The live affordance passes the participant check, but the clamp keeps the window in place. The handler marks it moved and announces its existing coordinates. A movement announcement should follow a change in position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dispatch permission mistaken for actual movement
- confidence: sure

## A flow split shade can paint over a pane above its target
- where: src/react/Container.tsx:762 (StoreContainer)
- scenario: Arrange unranked panes with overlapping CSS grid areas or negative margins in a flow container. Hover an exposed cross-axis edge of the lower pane to preview a split. The shade takes z-index 0 and is appended after every pane, so it covers the later sibling wherever it intersects the highlighted half. The shade should paint at the target’s position in the paint order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shade is appended after all equal-depth panes
- confidence: sure

## Zero-depth placed chrome can paint above a higher-depth pane
- where: src/react/Container.tsx:810 (StoreContainer)
- scenario: A custom overlapping layout places two panes at integer depths 0 and 1 without raise. The lower pane's chrome uses a positioned title bar with z-index 2. Its wrapper omits z-index, so the title bar participates in the container’s stacking context and can cover or intercept input on the depth-1 pane. A zero-depth pane should establish its own stack at the strategy’s specified depth.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: CSS auto substituted for explicit depth zero
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
