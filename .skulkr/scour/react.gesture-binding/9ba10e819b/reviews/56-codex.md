## Keyboard reveal can leave a retry attached after the revealed pane has rendered
- where: src/react/RevealHandle.tsx:212 (revealAndFocus)
- scenario: Reveal a strip group whose child is focus-capable but whose custom rendering omits its focus wrapper. The visible child keeps hasVisibleFocusCapability true, while revealedFocusTarget finds no DOM target. The retry remains subscribed to the store and observing the DOM indefinitely while the group stays shown and the user leaves focus alone.
- evidence: read
- severity: low
- size: function
- cause: retry has no completion path for a rendered group without a focus target
- confidence: likely

## Showing a root with zoom already requested can leave the workspace at zero height
- where: src/react/Workspace.tsx:753 (Workspace)
- scenario: In an auto-height workspace, start with its only root hidden, give the root a fixed height, and set zoom to that root. Show it through the store. The last unzoomed measurement was zero because the root had display none. The root becomes absolute immediately and the workspace uses the zero intrinsic height, so measuring the zoom frame returns zero height too. The root never gets an in-flow measurement with its declared height.
- evidence: read
- severity: medium
- size: function
- cause: zoom relies on a previous in-flow measurement
- confidence: sure

## A held workspace reveal can commit against a replacement anchor
- where: src/react/Workspace.tsx:740 (Workspace)
- scenario: Start dragging a reveal handle for a hidden workspace root. Replace the visible root on the other side of the seam with a new root using the same id, then release before the replacement publishes in a throttled store. The pressed handle still matches the hidden pane's lifecycle, and canCommitWorkspaceReveal combines the new anchor's visible lifecycle with the old anchor's measured box. The reveal succeeds even though the seam's endpoint changed during the press. Workspace resize dispatch checks both endpoint identities.
- evidence: read
- severity: medium
- size: function
- cause: reveal commit omits the endpoint identity check
- confidence: sure

## Navigation can leave the caret on a handle after selecting its pane
- where: src/react/focus/FocusProvider.tsx:561 (FocusProvider)
- scenario: With a pane selected in the store, tab onto a separator and press the arrow the separator delegates to navigation. A navigationPolicy can return the selected pane, for example to return from the separator to the owning pane. The handler consumes the key and calls focusNode with the existing selection. The caret remains on the separator because direct DOM focus for a same-node result is limited to F6 cycling.
- evidence: read
- severity: low
- size: line
- cause: same-selection caret handoff is limited to cycling
- confidence: sure

## A held Space key can activate a replacement click affordance
- where: src/react/affordances.tsx:610 (ClickAffordance)
- scenario: Focus a desktop minimize button and hold Space. Replace the window with another window of the same id while preserving the rendered button key, then release Space. The native button emits a click with detail zero. The binding guard is limited to pointer clicks, so the release minimizes the replacement window. Pointer presses across the same replacement are rejected.
- evidence: read
- severity: low
- size: function
- cause: keyboard press identity is absent
- confidence: sure

## Click affordances ignore explicit paint depth
- where: src/react/affordances.tsx:624 (ClickAffordance)
- scenario: Render the desktop icon control from src/layout/desktop.phase2.test.ts with rect.z 0 and paintDepth 10. A pane painted at depth 1 can cover its button and intercept the click despite the control's explicit depth. The drag and resize renderer honors paintDepth through hitArea.
- evidence: read
- severity: low
- size: line
- cause: click renderer bypasses shared depth resolution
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
