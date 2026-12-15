## Removing an active custom affordance leaves resize mode on
- where: src/react/affordances.tsx:185 (AffordanceLayer)
- scenario: A custom seam reports onActive(true) during a drag, then a host hides the affordance layer or changes strategy so the seam disappears. The layer prunes armed victims but keeps the removed handle in activeIds. Workspace stays in resize mode, or remains in that mode after the next handle reports that its drag ended. Removing the active handle should clear its contribution.
- evidence: read
- severity: medium
- size: function
- cause: missing active handle cleanup
- confidence: sure

## Pressing a grid span handle can move the cell before resizing it
- where: src/react/affordance-hit.ts:33 (raiseOnPress)
- scenario: Use a resizable auto-placed grid with four columns, three panes, room for a second row, and raise: 'click'. Pointerdown on the first pane's row-span handle raises it to the end of childOrder because the handle affects one child and the strategy is grid. The grid assigns the pane a different column before the drag runs. The keyboard resize leaves the order alone. A seam resize should keep the cell it started on.
- evidence: read
- severity: medium
- size: function
- cause: single-child grid resize treated as floating window chrome
- confidence: sure

## A nested overflow frame clips measured roots at its content edge
- where: src/react/Workspace.tsx:231 (measure)
- scenario: Put a root inside a 200px content-width frame with 20px horizontal padding and overflow hidden. A 220px root starting at the frame's content origin visibly extends into the right padding, up to the actual clip edge. Workspace cuts those last 20px out of its measurement, placing the seam too far inward and using the wrong extent for resize limits. Overflow hidden clips at the padding edge.
- evidence: read
- severity: medium
- size: line
- cause: direct parent content box reused as overflow clip
- confidence: sure

## Zoom leaves class-applied transforms on the root
- where: src/react/Workspace.tsx:556 (WorkspaceRoot)
- scenario: Give a WorkspaceRoot a class that sets transform: scale(.8) and zoom it. Workspace measures and assigns the full target frame, but clears transforms only from the inline style prop. The class transform still shrinks the root around its transform origin, leaving a border of unused workspace on every side. The zoomed root should fill the workspace frame.
- evidence: read
- severity: medium
- size: function
- cause: zoom resets only inline transforms
- confidence: sure

## An overlapping zero-depth resize handle takes clicks from a click affordance
- where: src/react/affordances.tsx:367 (ClickAffordance)
- scenario: A custom strategy emits a corner resize handle and a click control with the same rect depth of 0 and overlapping bounds. AffordanceLayer sorts the click control after the resize handle, but the resize hit box is assigned z-index 1 and the click control is assigned 0. A press in the overlap starts a resize instead of activating the control, despite the declared click priority.
- evidence: read
- severity: medium
- fix: src/react/affordance-hit.ts
- size: function
- cause: inconsistent effective stacking depth
- confidence: sure

## Model focus cannot find wrappers in an open shadow subtree
- where: src/react/focus/domFocusAdapter.ts:16 (focusWrapper)
- scenario: A host renders a pane into an open shadow root through a React portal under FocusProvider. Focusing the pane by pointer updates the store because focusOwner walks the composed tree. Moving focus to a light-DOM pane and then selecting the shadow pane through the store leaves DOM focus on the light-DOM pane. querySelectorAll cannot enter the shadow root even though inFocusScope accepts the shadow pane.
- evidence: read
- severity: medium
- size: function
- cause: wrapper lookup uses the light DOM while ownership uses the composed tree
- confidence: sure

## DOM-only remounts can drop the caret from the selected pane
- where: src/react/focus/FocusProvider.tsx:277 (FocusProvider)
- scenario: A host has a focused pane in a store-driven Container and changes a React key to remount that renderer while leaving the store's nodes and focus untouched. The old focused element is removed, and the replacement wrapper carries the selected tab stop, but the MutationObserver only recomputes entryId. No store notification requests presentation, so the caret falls back to the browser and the next arrow never reaches the pane. The selected replacement should recover the caret the layout held.
- evidence: read
- severity: medium
- size: function
- cause: focus presentation tied to store notifications
- confidence: likely

## A zoomed root is sized to the workspace even inside a smaller positioned frame
- where: src/react/Workspace.tsx:124 (measureZoomFrame)
- scenario: Place a WorkspaceRoot in a 300px-wide position: relative wrapper offset 100px inside a 900px-wide Workspace. With zoom active, README says the root fills the positioned ancestor. The adapter uses the ancestor only to convert coordinates and sets the root to 900px wide at left: -100px. The root overflows its host and can partially disappear if that positioned frame clips overflow.
- evidence: read
- severity: medium
- size: function
- cause: zoom size taken from a different box than the documented containing block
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
