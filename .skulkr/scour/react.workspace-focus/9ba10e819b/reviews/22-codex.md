## A viewport ref that becomes populated in a child-only commit can remain unbound
- where: src/react/useContainerLayout.ts:148 (useElementBinding)
- scenario: A component calls useContainerLayout with a ref passed to a stateful viewport child. The child starts collapsed and renders no element. It later expands from its own state and assigns the ref to a div. The hook's component does not commit again, and the null branch installed no observer. The layout stays without a viewport until an unrelated render of the hook's component. The same gap recurs after a child-only removal if the observer sees the cleared ref, disconnects, and the child later remounts.
- evidence: read
- severity: medium
- size: design
- cause: callback-free ref binding cannot observe null-to-element changes
- confidence: sure

## Inline reorder grips other than spans lose touch drags to page scrolling
- where: src/react/styles.css:137 (reorder grip rules)
- scenario: A touch-enabled reorder list uses an ordinary inline `<strong data-windease-handle>` as its grip under `reorder: 'handle'`. The hook marks it as a claim grip, but the stylesheet only gives spans a box on which `touch-action` applies. A swipe can scroll and cancel the drag, although the same marked grip works with a mouse.
- evidence: read
- severity: medium
- size: line
- cause: touch-action box fix is scoped to one inline tag
- confidence: sure

## Reversed-axis origin compensation uses a stale scroll range after a wrapper resize
- where: src/react/useContainerLayout.ts:724 (useOverflowOrigin)
- scenario: An RTL desktop with a fixed layout viewport is scrolled to -100 in a wrapper with 300px of horizontal scroll range. A CSS resize widens the wrapper by 50px without committing the layout hook. A window then extends the generated left margin by 40px. The actual range changes from 250 to 290px, but compensation uses 300 as the previous range and moves scrollLeft to -50 instead of preserving -100. Existing windows jump 50px when the new margin is added.
- evidence: read
- severity: medium
- size: function
- cause: previous scroll range sampled only on React commits
- confidence: sure

## A surviving child can lose its binding when it changes parent in the same commit as its old parent unmounts
- where: src/react/useNodeBinding.ts:102 (declaredDescendants), src/react/useNodeBinding.ts:189 (useNodeBinding)
- scenario: An explicitly parented Panel renders in an earlier React branch than its Zone A. In one update the panel changes its parentId to an existing Zone B, and a later retained branch removes A. The panel's insertion effect publishes B while the store still has the panel under A. A's teardown sees the mismatched declaration, excludes the panel from recovery, and destroys it with A. The retained panel has no pending attempt and stays absent instead of attaching to B.
- evidence: read
- severity: medium
- size: design
- cause: teardown cannot distinguish a committed parent prop change from a drag out of the declared parent
- confidence: sure

## Teardown throws if the rehome target is still registered with a destroyed lifecycle
- where: src/react/useNodeBinding.ts:118 (rehomeTarget)
- scenario: An application transitions its target container to destroyed through the node's lifecycle machine before removing the JSX zone that names it as rehome. The target still has its container capability, so the binding passes it to unregisterNode, which rejects a destroyed rehome destination before unregistering the JSX zone. Unmount throws and leaves the zone registered instead of cascading as it would for an absent target.
- evidence: read
- severity: low
- size: line
- cause: rehome validation checks capability and ancestry but omits lifecycle
- confidence: sure

## The final pointer-up resize can run with settling re-enabled
- where: src/react/useSettle.ts:84 (useSettle)
- scenario: Drag a strip seam in a fixed-size container, then release at a new position since the last pointermove. AffordanceHandle applies that last pointer sample and clears the active id in the same event. The render that sees the final pane sizes also sees a null active id and an unchanged viewport, so it can ease the last finger-driven movement after release.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: suppression ends with the active flag before the final resize has painted
- confidence: sure

## Adding an unrelated strategy resets a hook consumer's current pan and zoom
- where: src/react/useContainerLayout.ts:221 (useDropContainerLayout)
- scenario: A custom container uses useContainerLayout and calls setView from a zoom button. The application later adds a strategy for another container to the shared registry, preserving the first container's strategy. The registry identity changes and the hook builds a fresh host at the identity view. The custom container visibly jumps back to its original pan and zoom until the user sets it again.
- evidence: read
- severity: medium
- size: function
- cause: registry replacement recreates the host and discards presentation inputs
- confidence: sure

## Scrolling an ancestor leaves the live drop preview at the old layout-space cursor
- where: src/react/useContainerLayout.ts:312 (useDropContainerLayout)
- scenario: A hovered Container is inside a natively scrollable page section and uses a custom strategy that draws its preview at preview.cursor. While holding the drag still, the user wheels the ancestor with no scrollRef on this Container. The target box moves, but neither the controller's last pointer sample nor this host's view changes. The preview moves with the box and stays offset from the pointer until another pointermove.
- evidence: read
- severity: medium
- size: design
- cause: screen-to-layout preview conversion only reacts to preview and local view changes
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 8 findings, files read: 8 -->
