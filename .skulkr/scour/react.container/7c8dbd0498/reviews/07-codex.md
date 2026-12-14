## A chrome component's hooks run on the renderer's conditional hook path
- where: src/react/NodeRenderer.tsx:74 (NodeRenderer)
- scenario: Pass a component that uses useState as the handler for a visible node, then hide that node with store.hideNode. The handler's hooks belong to NodeRenderer because it calls the handler directly. The hidden render returns before those hooks and can throw "Rendered fewer hooks than expected". The renderer should mount and unmount the chrome component with the node's visibility.
- evidence: read
- severity: medium
- fix: src/react/NodeRenderer.tsx
- size: line
- cause: direct call of a React component after early returns
- confidence: sure

## Changing fit remounts every pane and resets its local state
- where: src/react/Container.tsx:459 (StoreContainer)
- scenario: Render a fixed-viewport container with an editable input in its pane chrome, edit it, and toggle fit between undefined and "contain". The branch inserts a frame above LayoutScope, replacing the existing subtree and discarding the input's value and focus. The presentation change should preserve the mounted pane.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: conditional ancestor changes the reconciliation path
- confidence: sure

## A partial child render moves memoized siblings to the end of the declared order
- where: src/react/ParentContext.tsx:59 (useChildRegistry)
- scenario: In a flow Zone, render two panels without explicit order values under a LayoutScope with a stable flow value, with the first memoized and the second receiving a changing title. When the Zone and second panel render again, reset clears the observations and only the second panel calls observe. Snapshot emits [second, first] and PresetShell writes that order even though the JSX still puts the first panel first. The store order should still match the declared order.
- evidence: read
- severity: medium
- fix: src/react/ParentContext.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: partial render observations outrank all retained positions
- confidence: sure

## Grabbing a padded grid track seam makes it jump under the pointer
- where: src/react/AffordanceHandle.tsx:185 (AffordanceHandle)
- scenario: On a grid with resizable pixel tracks, press 5px left of a column seam's center, inside its default padded hit area, then move 1px right. Grid's draggedTracks uses the absolute point minus the seam center, so the first move shrinks the track by 4px. The track should grow by 1px and keep the original grab offset. The adapter captures the offset but sends it only for step-based bounds, and the grid track reducer does not account for it.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/layout/grid/seams.ts
- size: function
- cause: absolute pointer travel discards the initial grab offset
- confidence: sure

## A scrolled sticky seam hides a pane without restoring its pre-drag sizes
- where: src/react/AffordanceHandle.tsx:91 (AffordanceHandle)
- scenario: In an overflowing strip with neighbor resizing and overshoot set to "hide", scroll until a sticky pane's seam shifts. Resize across that seam and continue past the clamp to hide a pane. The shifted dispatch wrapper in AffordanceLayer drops the handle's write set, so commitBury sees an empty set and restores no sizes. Revealing the pane should restore the row's pre-drag sizes, as it does when the seam is unshifted.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: line
- cause: scroll-coordinate dispatch wrapper drops the placement write set
- confidence: sure

## The split overlay uses the unscrolled position of a sticky pane
- where: src/react/Container.tsx:588 (StoreContainer)
- scenario: Enable splitOnDrop with splitPreview="element" in a scrolling strip, scroll a sticky pane past its original position, then drag over a split band on that pane. The hit test sees the stuck pane, but the overlay is drawn over its original rect, potentially outside the viewport. The overlay should shade the half of the pane under the pointer, as the preset path does.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: line
- cause: split preview call omits sticky scroll geometry
- confidence: sure

## Fit without a designed viewport still clips the container and discards its view
- where: src/react/Container.tsx:459 (StoreContainer)
- scenario: Use an auto-measured Container with a view, and enable fit while the designed viewport is unavailable. The fit binding resets the view to identity and StoreContainer inserts a clipping frame, even though there is no viewport to fit and the binding traces that fit is ignored. The regular auto-measured container should continue to use its view and clipping behavior until a designed viewport is supplied.
- evidence: read
- severity: low
- fix: src/react/Container.tsx, src/react/useContainerLayout.ts
- size: function
- cause: rendering and view selection test fit without checking for a designed viewport
- confidence: sure

## An armed seam can destroy a pane after arrange is locked
- where: src/react/AffordanceHandle.tsx:99 (AffordanceHandle)
- scenario: Arm a strip seam configured with overshoot "destroy". If the host locks the parent in a pointerup capture handler before the seam's release handler runs, the old handle is still mounted for that event. Commit checks the victim's destroy lock but bypasses ContainerHost's arrange and resize checks and unregisters the pane. Release should refuse the armed operation under the current arrange lock.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/react/affordances.tsx
- size: function
- cause: bury commit checks the victim but bypasses current affordance permissions
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 8 findings, files read: 6 -->
