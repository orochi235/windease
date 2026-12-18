## Click controls ignore their explicit paint depth
- where: src/react/affordances.tsx:624 (ClickAffordance)
- scenario: A custom strategy emits a click button with rect.z = 1 and paintDepth = 10 to put it above overlapping chrome at depth 5. The default button is painted at depth 1 and the chrome intercepts the click. The same explicit depth is honored for the drag, resize and reveal renderers via hitArea.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts
- size: line
- cause: click renderer bypasses paint depth
- confidence: sure

## Pane focus subscriptions stay in the old shadow tree after slot reassignment
- where: src/react/focus/FocusProvider.tsx:97 (usePaneFocusScope)
- scenario: A custom element reprojects mounted pane wrappers from one open shadow tree into another by changing slot assignments. The wrapper element and observe callback remain identical, so the effect keeps the old subscription even if React renders again. When focus moves from one pane to another within the new tree, retargeting can suppress delivery outside the tree because both ends retarget to the same host. The store then keeps the previous pane focused.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts
- size: function
- cause: shadow subscription keyed only by element identity
- confidence: likely

## A deferred reveal retains detached shadow trees
- where: src/react/RevealHandle.tsx:161 (revealAndFocus)
- scenario: A keyboard reveal selects a subtree with a visible focus-capable model node whose DOM wrapper is still withheld by the host. While the handoff is pending, the surrounding UI replaces open-shadow widgets inside the searched scope. Each retry adds the new shadow roots to the strong set, with listeners and mutation observations, but removed hosts remain retained until the handoff ends. A still-mounted scope can keep the handoff pending indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shadow subscriptions only accumulate during retry
- confidence: sure

## A diagonal workspace clip leaves a resize handle over clipped-out content
- where: src/react/Workspace.tsx:317 (measure)
- scenario: Both workspace roots share an ancestor with clip-path: polygon(0 0, 100% 0, 0 100%). At a vertical seam halfway across the frame the lower half of both panes is clipped. The polygon's bounding rectangle still spans the full frame and the handle rendered outside that ancestor catches pointer input in the empty lower half.
- evidence: read
- severity: medium
- fix: src/react/workspace-clip-path.ts, src/workspace.ts
- size: design
- cause: clip shape reduced to its outer bounds
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/placement-scroll.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 4 findings, files read: 9 -->
