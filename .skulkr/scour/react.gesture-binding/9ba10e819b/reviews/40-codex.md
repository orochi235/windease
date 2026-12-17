## Replacing the workspace store can leave custom gestures reported as active
- where: src/react/Workspace.tsx:613 (Workspace)
- scenario: A function-form renderer calls onActive(true) or onArm(victim), then a host composing providers through the exported raw Context changes its Store value during the gesture. The owner's new key unmounts the entire AffordanceLayer and its cleanup for removed handles never runs. The old custom callbacks are disabled on unmount, so the surviving Workspace can keep data-workspace-dragging set, suppress settle animations, or keep marking a pane armed until another gesture reports state.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx
- size: function
- cause: gesture state outlives its keyed owner
- confidence: sure

## Keyboard reveal overwrites a focus choice made by a show listener
- where: src/react/RevealHandle.tsx:72 (revealAndFocus)
- scenario: A keyboard user reveals a pane, and the host's node.transitioned listener selects another visible pane in response to the show. The listener runs before show returns. The immediate focus path still selects the revealed pane, and the deferred path snapshots the listener's new selection as its baseline and overwrites it once the wrapper mounts. A newer explicit focus choice should cancel the reveal's default focus transfer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus baseline captured after show delivers events
- confidence: sure

## A duplicate renderer can publish flow geometry under the wrong root origin
- where: src/react/focus/useFlowGeometry.ts:75 (useFlowGeometry)
- scenario: Render one store root twice, as exercised in Container.root-origin.test.tsx, with a CSS-flow branch in each copy. The placed geometry publisher only lets the copy that owns the root origin publish its placements. A flow branch in the other copy can still overwrite the same descendant rects on its own resize or scroll. Directional navigation can then score those descendants at positions inconsistent with their root and placed siblings.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: flow publication ignores geometry ownership
- confidence: sure

## Focus navigation can select a pane suppressed by content-visibility
- where: src/react/focus/domFocusAdapter.ts:101 (isVisibleFocusTarget)
- scenario: A host applies content-visibility: hidden to an ancestor of a placed pane while retaining its layout box and model node. The pane can retain its strategy rect. The DOM candidate filter still accepts the descendant because its visibility and display are unchanged, so navigation can select it and assign it the roving tab stop even though the browser skips the ancestor's contents and cannot focus that wrapper.
- evidence: read
- severity: medium
- fix: src/react/focus/FocusProvider.tsx
- size: function
- cause: visibility checks omit skipped ancestor contents
- confidence: sure

## A custom sticky seam can dispatch against an old scroll offset
- where: src/react/affordances.tsx:334 (AffordanceLayer)
- scenario: A function-form renderer starts a sticky seam drag and installs window listeners on pointerdown, retaining the supplied dispatch as part of that gesture. The scroller moves while the pointer is held. The same handle and listener remain mounted, but the saved dispatch subtracts the sticky offset from pointerdown from each new point. An absolute-position resize then uses the wrong point on the unscrolled track by the change in sticky offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mounted custom dispatch closes over render-time geometry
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

<!-- done: 5 findings, files read: 9 -->
