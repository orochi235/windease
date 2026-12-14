## Zoom can enlarge a workspace with vertical padding or borders
- where: src/react/Workspace.tsx:230 (Workspace)
- scenario: Give a workspace a 300px content-box height and 10px of padding on each vertical edge, then zoom a root. The saved offsetHeight is 320px and is applied as a content-box minHeight, which makes the outer height 340px. Zoom should preserve the original outer height.
- evidence: read
- severity: medium
- size: function
- cause: border-box measurement replayed as a CSS content size
- confidence: sure

## Zoom drops the height floor when the host uses an intrinsic CSS minimum
- where: src/react/Workspace.tsx:280 (Workspace)
- scenario: A workspace uses style={{ minHeight: 'min-content' }} and gets its height from an in-flow root. Zoom takes the root out of flow and emits max(300px, min-content), which CSS rejects. The workspace can collapse despite the remembered height.
- evidence: read
- severity: low
- size: function
- cause: intrinsic sizing keywords interpolated into a numeric CSS function
- confidence: sure

## A workspace starting with a saved zoom can collapse to zero height
- where: src/react/Workspace.tsx:230 (Workspace)
- scenario: Restore a snapshot with a root's hints.zoom set and mount a workspace whose height comes from its in-flow roots. The first layout that knows about the registered roots already zooms one, and the earlier layout effect skips saving the height as soon as it sees zoom. If the initial registration/store layout has no sized root content yet, the saved height stays zero. The zoomed root is absolute and the others are display:none, leaving no height for the restored root.
- evidence: read
- severity: medium
- size: function
- cause: zoom height depends on a prior unzoomed measurement
- confidence: likely

## A late reveal release can show a pane in its new parent
- where: src/react/RevealHandle.tsx:65 (RevealHandle)
- scenario: Start dragging a strip reveal, then move that hidden pane to another container and release before React removes the old button. The handle has no live parent check and commitReveal checks only that the ID is still hidden. The pane becomes visible in the destination even though the pressed handle belongs to the old strip.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx
- size: design
- cause: reveal target identified by ID without rechecking ownership
- confidence: sure

## A reveal gesture can stay active after pointer capture is lost and release is missed
- where: src/react/RevealHandle.tsx:187 (RevealHandle)
- scenario: Release pointer capture externally during a mouse drag, then release outside the browser window. This handle has no lost-capture or blur recovery, and the window release listener cannot see that release. The armed indicator and owner resize state can persist, and the next press is ignored while press.current is occupied. Waiting for a window release is appropriate when one arrives, but the next press must be usable if it never arrives.
- evidence: read
- severity: medium
- size: function
- cause: fallback depends entirely on release delivery or Escape
- confidence: likely

## Scrolling an ancestor leaves published flow geometry at the old positions
- where: src/react/focus/useFlowGeometry.ts:74 (useFlowGeometry)
- scenario: Put two flow containers inside an ancestor scroller, scroll one branch from the ancestor, then use the published geometry from a menu that calls resolveNavigation. The scroll event does not pass through either measured container, no observed element changes size, and there need not be a React commit. The registry keeps the pre-scroll positions until a caller explicitly refreshes the flow measurements, although the exported geometry source is used as current geometry.
- evidence: read
- severity: medium
- size: function
- cause: scroll listener only sees scrolling in the measured subtree
- confidence: sure

## A desktop's inner resize seam can intercept clicks on its lowest window
- where: src/react/affordance-hit.ts:97 (hitArea)
- scenario: Wrap a resizable strip with desktopStrategy and place a desktop window over the strip's icon seam. The inner strip reports the seam at z=0 and the desktop puts its lowest window at z=1. hitArea promotes the seam to z-index 1, and the affordance is rendered later than the window, so a press on the window body over the seam resizes the icon layer.
- evidence: read
- severity: medium
- size: function
- cause: hit box depth floor overrides the composed layout's layering
- confidence: sure

## A nonfocusable pane wrapper can move a different pane with Shift+Arrow
- where: src/react/focus/FocusProvider.tsx:269 (FocusProvider)
- scenario: In a store-driven Container, focus pane A, then click the plain wrapper of a sibling node B created without the focus capability. The wrapper is programmatically focusable with tabIndex -1, but focusin does not change the model selection to B. Shift+Arrow while B owns DOM focus passes the data-node check and rearranges A. The shortcut should use the wrapper that owns focus or be inert there.
- evidence: read
- severity: medium
- size: function
- cause: key eligibility and move source come from different panes
- confidence: sure

## Navigation can move model focus to a pane with no wrapper in the provider
- where: src/react/focus/FocusProvider.tsx:333 (FocusProvider)
- scenario: Render a store's visible panes and set its documented navigationPolicy to return a visible focusable pane that has been removed from the current DOM view while its store node remains. The resolver accepts the policy's choice, and the final check allows a missing wrapper. The key is consumed and the store selects the missing pane, while the DOM adapter cannot move the caret. A DOM keyboard move should require a target this binding can present.
- evidence: read
- severity: medium
- size: line
- cause: optional visibility check treats a missing wrapper as eligible
- confidence: likely

## Dragging a tiled seam can reorder the desktop's icons
- where: src/react/affordance-hit.ts:30 (raiseOnPress)
- scenario: Use desktopStrategy(stripStrategy) with raise:'click' and a resizable strip icon row whose seam has a single affected icon, as in the default non-neighbor strip resize mode. Press that seam. The parent strategy ID is desktop and the affects list has one entry, so the guard calls store.raise on the icon and moves it to the end of the icon row before the resize starts. A seam press should preserve the tiled order.
- evidence: read
- severity: medium
- fix: src/layout/desktop/layout.ts
- size: function
- cause: tiled seam detection relies on the outer strategy ID and affected count
- confidence: sure

## An inert root can keep the layout's only roving Tab stop
- where: src/react/focus/FocusProvider.tsx:244 (FocusProvider)
- scenario: Put two placed containers in a FocusProvider. Focus a pane in the first root, then mark that root's host div inert to temporarily disable it. Its placed geometry is unchanged and the wrapper still exists, so entryId remains tied to the focused pane in the inert subtree. The second root's wrappers all stay at tabIndex -1, although it is still usable and should receive the layout's Tab stop.
- evidence: read
- severity: medium
- size: function
- cause: roving eligibility ignores inert ancestors
- confidence: sure

## Workspace reveal accepts a release after its visible neighbor has been hidden
- where: src/react/Workspace.tsx:268 (Workspace)
- scenario: Arm a workspace reveal on a two-root seam, then hide the currently visible root and release before the stale button unmounts. The live permit checks both roots still exist and are unlocked, but does not ask whether the reveal still has a visible neighbor. The stale gesture opens the other root even though the seam should now have no handle.
- evidence: read
- severity: medium
- fix: src/workspace.ts
- size: function
- cause: commit checks root identity and locks without rechecking seam visibility
- confidence: sure

## Scrolling a reveal under a sticky pane removes its keyboard action
- where: src/react/affordances.tsx:242 (AffordanceLayer)
- scenario: In a scrolling strip with a frozen leading pane, Tab to the button for a hidden pane and scroll until the button's visual rect is under the frozen pane. Clipping shrinks the rect to zero and the layer unmounts the focused button, so Enter can no longer reveal the pane and the user's focus is lost. Clipping the pointer target should preserve the keyboard action, as it does for regular separators.
- evidence: read
- severity: medium
- size: function
- cause: clipped pointer geometry controls keyboard mount lifetime
- confidence: sure

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 13 findings, files read: 8 -->
