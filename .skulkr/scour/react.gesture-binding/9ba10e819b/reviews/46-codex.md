## Keyboard reveal leaves document listeners behind when the pane has no focus target
- where: src/react/RevealHandle.tsx:125 (revealAndFocus)
- scenario: Reveal a workspace zone containing only non-focusable content with Enter. The workspace box receives fallback DOM focus, then the search always returns no focusable node. While the user leaves focus there, the completed reveal keeps a store subscription, a document-wide mutation observer and capture listeners alive indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no terminal path for a completed reveal with no focusable descendant
- confidence: sure

## Keyboard navigation can select a pane the browser makes inert behind a modal
- where: src/react/focus/domFocusAdapter.ts:96 (isVisibleFocusTarget)
- scenario: Put two rendered workspace roots under one FocusProvider, with a pane from one root inside a native dialog opened by showModal() and a pane from the other root outside the dialog. With the dialog pane focused, F6 can select the outside pane because it has a visible box and no inert attribute. The store selects it, but the browser refuses DOM focus outside the modal, so subsequent navigation starts from a pane the user never reached.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: visibility check misses browser-imposed modal inertness
- confidence: sure

## A custom resize gesture survives a store swap and writes to the replacement store
- where: src/react/affordances.tsx:186 (CustomAffordance)
- scenario: Use the CustomSeam story's GripSeam renderer on a Container, start dragging a seam, and replace the Provider store with a second store containing the same container and pane IDs. The seam has the same React key, so the custom renderer retains the press. Its old dispatch callback reads the latest dispatcher and the next pointer move resizes the replacement store. A press started against the old store should end with that binding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom handle identity omits the store and container binding
- confidence: sure

## Replacing a window during a click can send the close request to its replacement
- where: src/react/affordances.tsx:497 (ClickAffordance)
- scenario: Press a desktop window's close button, then let the host unregister the window and register a replacement under the same ID in one store transaction before releasing. React retains the button because the affordance ID is unchanged. The ensuing native click dispatches against the replacement's live control, which can close the replacement if the host handles close requests. The press should be invalidated when the original window's lifecycle is replaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click activation has no pressed lifecycle identity
- confidence: sure

## Workspace custom seams silently drop their dispatch completion callback
- where: src/react/Workspace.tsx:581 (Workspace)
- scenario: A function-form Workspace renderer passes an onDispatched callback as the fifth argument to the supplied dispatch function, for example to report a successful resize using the live seam. The resize succeeds but the callback never runs. The same typed callback is invoked by Container for an accepted dispatch.
- evidence: read
- severity: low
- fix: src/workspace.ts
- size: function
- cause: workspace dispatcher discards the fifth argument
- confidence: sure

## Re-slotting a workspace root leaves its seam listening to the old scroller
- where: src/react/Workspace.tsx:550 (Workspace)
- scenario: A host places a WorkspaceRoot inside a slotted light-DOM wrapper and switches that wrapper between two equal-sized scrolling frames in an open shadow root. The root element and its size stay the same. After the switch, scrolling the new frame moves the root but leaves the seam and its hit area at the old coordinates. Even a subsequent measurement does not move the scroll listener to the new frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observer ancestry is captured once per root element set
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

<!-- done: 6 findings, files read: 9 -->
