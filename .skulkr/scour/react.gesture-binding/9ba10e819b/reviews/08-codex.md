## Zoomed workspace roots retain margins that keep them from filling the workspace
- where: src/react/Workspace.tsx:313 (WorkspaceRoot)
- scenario: Give a workspace root `style={{ margin: 12 }}` to space it from its neighbors, then zoom it. The zoom rule sets absolute positioning and zero insets, but the retained margins inset the root's border box by another 12px on each side. The zoomed root should fill the workspace.
- evidence: read
- severity: low
- fix:
- size: line
- cause: root margins survive the zoom box reset
- confidence: sure

## Keyboard navigation stalls on a workspace root hidden by zoom
- where: src/react/focus/FocusProvider.tsx:306 (FocusProvider)
- scenario: Configure a navigationPolicy to cycle through the host's ordered list of panes, with two panes in the main root and one in a sidebar. Zoom the main root and press F6 from a pane whose next policy target is in the sidebar. The sidebar pane remains visible in the model while its WorkspaceRoot is withheld. The resolver accepts the policy answer and the binding drops it without trying built-in navigation, so repeated F6 presses cannot reach the other visible pane. The documented fallback for an invisible policy target should apply.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: workspace visibility is applied after choosing a navigation target
- confidence: sure

## Dragging a frozen seam drops the write set needed to restore controlled panes on hide
- where: src/react/affordances.tsx:191 (AffordanceLayer)
- scenario: Use a horizontally scrolling strip with a sticky pane, neighbor resizing, `overshoot: 'hide'`, and a controlled pane whose placement changes are applied by its host. Scroll until the sticky seam shifts, then drag the seam past a pane's floor and release. The shifted dispatch forwards the corrected pointer but drops the write set supplied by AffordanceHandle. The bury sees an empty write set and hides the victim without restoring the drag's size changes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sticky dispatch wrapper drops its second argument
- confidence: sure

## A model update steals focus from inputs inside a nonfocusable child node
- where: src/react/focus/domFocusAdapter.ts:57 (createDomFocusAdapter)
- scenario: Put a plain Zone inside a focusable Panel that hosts children, with a text input inside the Zone. Tabbing into the input makes FocusProvider walk past the nonfocusable Zone to select the Panel. When the store presents that selection, the adapter compares only the nearest data-node wrapper, finds the Zone and focuses the Panel wrapper, taking the caret out of the input. Presentation should preserve focus on the input that already produced that model selection.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: focus adoption and presentation disagree about nested nonfocusable wrappers
- confidence: sure

## A scrolled sticky pane can cover the reveal handle for a hidden pane
- where: src/react/affordances.tsx:179 (AffordanceLayer)
- scenario: In a horizontal scrolling strip with a full-height sticky first pane and a buried pane farther right, scroll until the hidden pane's reveal slot passes under the sticky first pane. The reveal affordance has no bounds orientation, so the layer skips frozen clipping. The sticky pane at depth 2 covers the handle at depth 1, even when its hit padding crosses out from under the pane, leaving any exposed padding interactive without a visible handle. The visible area and the pointer hit area should agree at the frozen edge.
- evidence: read
- severity: low
- fix: src/react/RevealHandle.tsx
- size: function
- cause: reveal handles bypass frozen-band clipping
- confidence: sure

## F6 does nothing from a seam before any pane has taken focus
- where: src/react/focus/FocusProvider.tsx:257 (FocusProvider)
- scenario: In a newly opened workspace with no model selection, Shift+Tab from a control after the workspace onto its last seam, then press F6. The separator sits outside the panes and does not set model focus. The handler exits before reading the key, although F6 is documented to work anywhere in the layout and there are visible panes to enter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the cycle shortcut requires an existing model selection
- confidence: sure

## Flow geometry stays in its old position when an ancestor scroller moves it
- where: src/react/focus/useFlowGeometry.ts:70 (useFlowGeometry)
- scenario: Put a plain Zone with flow children inside an overflow-scrolling host div, alongside a separate stationary root, and use the public GeometrySource for a host keyboard shortcut or command. Scroll the host div without resizing anything, then query a pane rect. The scroll event's propagation path excludes the Zone, and the children retain their size, so the source returns the pre-scroll document coordinates. The built-in key handler refreshes flow geometry before resolving, while the public source still answers using the stale rect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: flow measures descendant scroll but does not observe ancestor scroll
- confidence: sure

## Reveal activation ignores an arrangement lock set before React removes the handle
- where: src/react/RevealHandle.tsx:215 (RevealHandle)
- scenario: A host applies `lock.arrange` to a strip in an ancestor `onKeyDownCapture` when it takes control of the arrangement. The hidden pane's reveal button is still mounted as Enter bubbles, so it calls commitReveal and shows the pane. The host's normal affordance dispatch checks the current lock before applying a gesture, while the reveal keyboard, click and pointer completion paths only check that the pane remains hidden.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reveal activation relies on the lock state from the render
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

<!-- done: 8 findings, files read: 8 -->
