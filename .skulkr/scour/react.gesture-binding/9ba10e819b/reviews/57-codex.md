## Keyboard reveal leaves a pending focus request when the visible target never mounts
- where: src/react/RevealHandle.tsx:201 (revealAndFocus)
- scenario: A revealed focus-capable pane is withheld by a custom strategy after it becomes visible, with its focus root still mounted. No wrapper ever appears, but the lifecycle-only capability check keeps the document listeners, mutation observer and store subscription installed indefinitely. A later layout that finally mounts the pane can take focus long after activation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retry termination tests lifecycle capability rather than presentation
- confidence: sure

## A held Space press can activate a replacement pane's desktop control
- where: src/react/affordances.tsx:609 (ClickAffordance)
- scenario: Hold Space on a focused desktop control such as Close, then replace the window under the same node ID before keyup, for example by restoring a snapshot that replaces the node. The affordance retains its React key and native button. The browser's keyboard click has detail zero, so release dispatches against the replacement, although the corresponding pointer press would be rejected by the lifecycle binding check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press binding is recorded and verified only for pointer activation
- confidence: likely

## A circular CSS clip leaves the workspace seam active outside the clipped pane
- where: src/react/Workspace.tsx:317 (measure)
- scenario: Put a workspace root inside a frame with a circular clip-path and place the adjoining root near the circle's right edge. Near the top of the overlapping bounding boxes the circle exposes no pane at the seam, but the workspace still draws and accepts pointer presses there because it keeps only the clip's bounding rectangle. The seam is rendered outside the clipped frame and therefore does not inherit its CSS clipping.
- evidence: read
- severity: low
- fix: src/react/workspace-clip-path.ts, src/workspace.ts
- size: design
- cause: nonrectangular CSS clips are reduced to rectangular bounds
- confidence: sure

## Flow measurement can overwrite a pane's geometry with a different store's pane
- where: src/react/focus/useFlowGeometry.ts:130 (useFlowGeometry)
- scenario: A flow container uses an open shadow host for projected children. A separate Provider and FocusProvider in the projected content renders a pane whose ID is also used by the outer store. The projected traversal accepts its data-node as an outer pane and can overwrite the genuine pane's rect when it visits the foreign wrapper later. Directional focus in the outer store then scores the real pane at the foreign pane's position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: projected discovery does not check the rendered container or focus scope
- confidence: likely

## Stylesheet changes can leave the focus provider without a working tab entry
- where: src/react/focus/FocusProvider.tsx:423 (observeVisibility)
- scenario: In a placed layout with a selected pane and a second visible pane, add a stylesheet to the document head that hides the selected wrapper without changing its attributes or the layout viewport. The provider observes its subtree and ancestor attributes, and only listens to window resize. Without another store or geometry notification, the hidden pane keeps the sole tabIndex 0 and Tab skips the visible pane as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: roving tab stop is cached across external stylesheet changes
- confidence: likely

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

<!-- done: 5 findings, files read: 9 -->
