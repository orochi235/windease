## A partial child render can reorder unchanged JSX siblings
- where: src/react/ParentContext.tsx:59 (useChildRegistry.snapshot)
- scenario: A preset container has JSX children A then B, both with the same sort priority. On a parent render, A's memoized subtree bails out and B renders with a new title. The parent resets observations, so the snapshot prepends B and appends A from its committed entries. Reconciliation writes B,A even though JSX still declares A,B.
- evidence: read
- severity: medium
- fix: src/react/presets/shell/PresetShell.tsx, src/react/useNodeBinding.ts
- size: design
- cause: partial render observations replace committed sibling positions
- confidence: sure

## A fitted container remounts its entire pane tree when fit is toggled
- where: src/react/Container.tsx:458 (StoreContainer)
- scenario: A workspace toggles Fit to window for an already open editor pane. Adding or removing fit replaces the top-level LayoutScope with a div or vice versa. React unmounts the old subtree and mounts the editor again, discarding local edits, focus and active gestures even though the container and child IDs did not change.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: conditional frame changes the React ancestor tree
- confidence: sure

## Element split previews scroll away from frozen panes
- where: src/react/Container.tsx:588 (StoreContainer)
- scenario: A store-driven scrollable strip has a sticky leading pane, splitOnDrop enabled and splitPreview="element". Scroll until the pane sticks, then hover its split band. Hit-testing uses the drawn pane but the shaded half is computed from its unscrolled placement, so the shade can appear beneath another pane or outside the visible area. The preset path supplies sticky geometry to the same helper.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: line
- cause: sticky layout context omitted from split preview calculation
- confidence: sure

## A fast push past a seam floor can fail to arm the bury
- where: src/react/AffordanceHandle.tsx:133 (AffordanceHandle.advanceBury)
- scenario: Drag a neighbor seam with overshoot="hide" toward a pane that has 10 px before its floor. Deliver one move of 10 px plus more than the bury threshold and release. The resize reaches the floor, but arm tracking sees the pre-move atMax=false (or atMin=false) and counts none of the excess. A slower sequence with the same endpoint hides the pane.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx, src/layout/seam-bury.ts
- size: function
- cause: overshoot tracking uses only the clamp state before the move
- confidence: sure

## An armed seam can still bury a pane after its container is locked
- where: src/react/AffordanceHandle.tsx:100 (AffordanceHandle gesture commit)
- scenario: Arm a strip seam configured to destroy at overshoot. The host sets lock.arrange on the strip in a pointerup capture handler before the handle receives pointerup. The handle's rendered affordance still exists, so release checks the victim's destroy lock and unregisters it despite the strip's arrange lock. The host's regular affordance dispatch checks that lock against truth.
- evidence: read
- severity: medium
- fix: src/react/affordances.tsx, src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: bury commit bypasses the host's current affordance eligibility checks
- confidence: sure

## Clipping hit padding can shift a stepped strip seam on the first move
- where: src/react/AffordanceHandle.tsx:222 (AffordanceHandle.onPointerDown)
- scenario: In a scrolling stepped strip, place a regular seam just beside a sticky pane so the frozen band clips only the seam's leading hit padding. The press offset is measured from the now asymmetric hit box's center. The pointer move subtracts that offset to recover the seam center, shifting the requested extent by the difference between the two centers. A move near the rounding threshold can snap a whole step early or late.
- evidence: read
- severity: low
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: grab offset uses the clipped hit box center
- confidence: sure

## A seam drag drops motion delivered with pointerup
- where: src/react/AffordanceHandle.tsx:269 (AffordanceHandle.onPointerUp)
- scenario: A user moves a strip seam and lifts their finger at a different coordinate from the last delivered pointermove. Release immediately clears the last sample and commits without using the pointerup coordinate. The pane stops at the previous sample, and a threshold reached on release is missed. The reveal handle already consumes the release sample.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: release commits without processing the final pointer position
- confidence: sure

## Escape cannot cancel a seam drag in a portaled iframe
- where: src/react/AffordanceHandle.tsx:313 (AffordanceHandle Escape effect)
- scenario: An app portals its editor into a same-origin iframe and arms a seam bury by dragging there. Press Escape in the iframe, then release the pointer. The Escape listener was attached to the outer window and never sees the iframe key event, so release can still bury the pane. The capture-failure release watcher also attaches to the wrong window.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: gesture listeners use the ambient window instead of the handle's window
- confidence: sure

## Switching a pane to content sizing discards its local UI state
- where: src/react/Container.tsx:595 (StoreContainer)
- scenario: The app calls setHints to switch an already placed editor pane to content height while retaining its ID, chrome and placement. The editor's NodeRenderer becomes a child of a newly added MeasuredContent component, so React unmounts the original editor and loses local form state or focus while applying a sizing hint.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx
- size: function
- cause: sizing hint changes the pane's React ancestor tree
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 9 findings, files read: 6 -->
