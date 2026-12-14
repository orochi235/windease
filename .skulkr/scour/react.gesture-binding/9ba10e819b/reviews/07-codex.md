## Workspace keeps a seam drawn after one endpoint becomes a member
- where: src/react/Workspace.tsx:131 (arrangementKey)
- scenario: Restore a snapshot into the current store with deserialize(store, snapshot), attaching one of two roots under another container while the WorkspaceRoot boxes still have the same IDs and CSS sizes. The arrangement snapshot stays the same because it omits membership. The old seam remains visible and focusable even though dispatch now refuses to move it. A fresh arrangement would remove it.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: line
- cause: arrangement snapshot omits root membership
- confidence: sure

## Switching off custom affordances can leave a pane marked for burial
- where: src/react/affordances.tsx:154 (AffordanceLayer)
- scenario: A custom seam calls onArm with a victim, then the app disables affordances while the gesture is armed. The renderer is allowed to manage the gesture with its own pointer handlers and report null on release. Removing its DOM while the pointer is held removes that release path. The layer keeps the victim in its map and the pane still shows the armed marker after the seam disappears.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: custom arm state outlives its rendered handle
- confidence: sure

## A clipped seam still gives its custom renderer the full hit padding
- where: src/react/affordances.tsx:205 (AffordanceLayer)
- scenario: Give a sticky grid a custom seam renderer that expands the displayed rect by the supplied hitPad, like the built-in renderer. Scroll a column seam so its visible edge sits a pixel beside the frozen column. The custom handle's hit box covers the frozen pane and can intercept a press there. The built-in branch clips this exact overlap, but the custom callback receives neither a clipped hit rect nor the clip function.
- evidence: read
- severity: low
- fix: src/react/affordances.tsx
- size: design
- cause: frozen hit clipping is only passed to built-in handles
- confidence: sure

## A reveal can commit after the host has locked its seam
- where: src/react/RevealHandle.tsx:55 (RevealHandle)
- scenario: Start dragging an armed Workspace reveal, then have the host set resize lock on the visible neighbor before the release, while the React tree still shows the old affordance. Releasing shows the hidden root because the handle commits the captured affordance directly and commitReveal only checks that its target is hidden. Workspace resize dispatch checks current locks, and a fresh arrangement removes the locked reveal. Keyboard activation of the stale button follows the same direct commit path.
- evidence: read
- severity: medium
- fix: src/react/RevealHandle.tsx, src/react/affordances.tsx, src/react/Workspace.tsx
- size: design
- cause: reveal bypasses current host permission checks
- confidence: sure

## Pressing a handle raises a window without a focus change in focus-only mode
- where: src/react/affordance-hit.ts:29 (raiseOnPress)
- scenario: Set raise to 'focus', display overlapping desktop windows with draggable title bands, and press the exposed title band of the rear window. The sibling handle directly raises the rear window while model focus stays where it was. Clicking nonfocusable content in the same window with no focus transition does not raise it, and the documented focus-only policy raises on focus.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts
- size: function
- cause: direct press raise treats both raise modes alike
- confidence: sure

## A zoomed workspace root retains its layout margins
- where: src/react/Workspace.tsx:314 (WorkspaceRoot)
- scenario: Give a root an ordinary inline margin to leave a gap around it in the host's layout, then zoom it. The zoomed root keeps that margin, so the absolute inset-zero box stays inset by the margins instead of filling the workspace.
- evidence: read
- severity: low
- fix: src/react/Workspace.tsx, src/react/styles.css
- size: function
- cause: zoom resets dimensions and insets but leaves margins
- confidence: sure

## Keyboard rearrangement can move a pane into a withheld workspace root
- where: src/react/focus/FocusProvider.tsx:284 (FocusProvider)
- scenario: A navigation policy returns the ID of the intended neighboring pane. Zoom one Workspace root, withholding that neighboring pane in a second root. Plain Arrow refuses the destination after checking its DOM ancestor, while Shift+Arrow uses the same policy result and reparents the focused pane into the invisible root. Both actions should refuse the withheld destination.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx, src/move.ts
- size: design
- cause: move intent bypasses the binding's destination visibility check
- confidence: sure

## Keyboard navigation can send selection to an unrendered pane
- where: src/react/focus/FocusProvider.tsx:307 (FocusProvider)
- scenario: Keep two roots in the store and switch which one is rendered without unregistering the other. A navigation policy returns a visible focus-capable node in the unrendered root. The missing wrapper passes the optional-chain guard, so the key is consumed and model focus leaves the rendered pane, but the adapter cannot present the destination. The binding should treat that answer as unreachable in its subtree.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: line
- cause: missing wrapper passes destination validation
- confidence: sure

## DOM focus restoration can steal focus from an input inside a nonfocusable nested container
- where: src/react/focus/domFocusAdapter.ts:57 (createDomFocusAdapter)
- scenario: Put an input inside a plain Zone nested in a focusable Panel. Tabbing into the input makes FocusProvider skip the Zone's nonfocusable data-node and select the Panel. When that selection is presented, the adapter sees the Zone as the input's closest data-node, assumes the input is outside the selection, and focuses the Panel wrapper, pulling the caret out of the input.
- evidence: read
- severity: medium
- fix: src/react/focus/domFocusAdapter.ts, src/react/focus/FocusProvider.tsx
- size: function
- cause: focus ownership uses different ancestor rules in each direction
- confidence: sure

## Flow geometry drops the offset introduced by a positioned pane's chrome
- where: src/react/focus/useFlowGeometry.ts:45 (useFlowGeometry)
- scenario: Render a parented pane through Container chrome with a title above a nested flow Container. The parent's registry rect starts at the pane's outer top, while the measured flow container starts below the title. The hook subtracts the nested container's actual top and adds the outer pane's top, publishing flow children a title-height above their visible positions. Directional navigation can therefore prefer the wrong pane across branches.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: nested origin assumes chrome and flow container start at the same point
- confidence: sure

## Flow geometry keeps observing a detached box after a fit frame is toggled
- where: src/react/focus/useFlowGeometry.ts:91 (useFlowGeometry)
- scenario: Toggle Container's fit prop on a flow container when the derived view remains the identity, such as when the designed viewport already matches the frame. Container adds a wrapper and remounts its measured div. The hook remeasures at commit, but its observation effect depends on the stable ref object and scalar view, so it remains attached to the old div. Later CSS-driven resizes or scrolls on the replacement div leave published child rects stale until an explicit refresh or render.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts, src/react/Container.tsx
- size: design
- cause: observation lifetime follows a ref object instead of its element
- confidence: sure

## An inner workspace scroller moves roots away from their seams
- where: src/react/Workspace.tsx:227 (Workspace)
- scenario: Place two WorkspaceRoot boxes in a fixed-size overflow:auto child of Workspace, which allows roots at any DOM depth. Scroll the inner element without changing any element's size. The roots move relative to the workspace, but no ResizeObserver notification or React commit runs the measurement, leaving seams drawn and hit-tested at their pre-scroll locations.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx
- size: function
- cause: measurement is not invalidated by descendant scroll
- confidence: sure

## Replacing the store can leave DOM focus on the previous store's selected pane
- where: src/react/focus/FocusProvider.tsx:178 (FocusProvider)
- scenario: Compose the exported raw store Context.Provider as in FocusProvider.test.tsx. With DOM focus on pane A, substitute a store that renders the same pane IDs but already has B selected. React keeps the existing A wrapper and caret. The effect records B as lastFocused but skips presentation because the provider already initialized. DOM focus can stay on A indefinitely, and the next arrow from A uses B as its source.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: store changes reset the comparison baseline without presenting the new selection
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
