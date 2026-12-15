## A workspace reveal can finish on a replacement seam
- where: src/react/RevealHandle.tsx:139 (RevealHandle)
- scenario: Start pulling a hidden root's reveal handle, then replace that seam with one connecting the same hidden root to a different visible neighbor on the same side. Workspace keeps the handle ID, kind, pane and direction, so the gesture keeps the first seam's travel and release can show the root through the second seam. Changing the seam under the pointer should cancel that press.
- evidence: read
- severity: medium
- fix: src/react/Workspace.tsx, src/react/affordances.tsx
- size: function
- cause: press identity omits the workspace seam endpoints
- confidence: sure

## Zooming a workspace drops the host's CSS containment
- where: src/react/Workspace.tsx:359 (Workspace)
- scenario: Give the workspace inline `contain: 'layout paint'` to isolate stacking and clip drawing at its border. Zooming replaces it with `contain: 'size'`, so content that extends past the workspace can paint over neighboring UI. The zoom sizing should preserve the host's other containment settings.
- evidence: read
- severity: medium
- size: function
- cause: zoom replaces containment instead of adding size containment
- confidence: sure

## Starting a grid span resize can move the cell before the first delta
- where: src/react/affordance-hit.ts:28 (raiseOnPress)
- scenario: Enable click-raise and span resizing on an auto-placed grid, then press the resize grip of a nonlast cell. The grid's grip has bounds and one affected child, so it bypasses the tiled-seam check. Raising reorders the grid's child list and moves the cell and grip before any resize delta. Pressing a tiled resize grip should leave cell order intact.
- evidence: read
- severity: medium
- size: function
- cause: tiled resize detection excludes single-child grid grips
- confidence: sure

## A reveal can leave the workspace marked as dragging when its commit throws
- where: src/react/RevealHandle.tsx:133 (finish)
- scenario: A host handles `transaction.begin` for `seam-show` by removing the hidden pane, for example while reconciling a project switch. The reveal checked that pane before opening the transaction, then `showNode` throws because the pane is gone. `finish` skips `setActive(false)` after clearing the press. If the workspace keeps mounting the handle while the store publication is held, it keeps reporting an active resize until teardown. The active notification should be released on every exit.
- evidence: read
- severity: low
- size: line
- cause: owner cleanup follows a fallible commit without a finally block
- confidence: sure

## Model focus is lost when a selected pane mounts after the post-commit retry
- where: src/react/focus/FocusProvider.tsx:211 (FocusProvider)
- scenario: Select a registered pane while a lazily loaded layout is still showing its Suspense fallback. Both presentation attempts miss its wrapper, and the second clears the request. When the pane finally mounts and publishes geometry, it can get a tab stop, but actual DOM focus stays outside until another focus change. The outstanding selection should reach the wrapper when it becomes available.
- evidence: read
- severity: medium
- size: function
- cause: pending presentation is consumed before a wrapper exists
- confidence: sure

## Flow measurements suppress the collapse-policy fallback
- where: src/react/focus/useGeometrySource.ts:110 (useGeometrySource)
- scenario: Use the built-in collapse policy with an empty focusable child container in a flow layout. Its CSS box supplies a positive measured rect, with no collapse metadata. The geometry source reports explicit false, so navigation skips the collapse policy and F6 includes the pane even when that policy collapses it to zero. A flow observation with unknown collapse state should let the resolver consult the policy.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: absent collapse metadata is coerced to false
- confidence: sure

## A stale strip reveal can show a pane after its parent turns off reveal gestures
- where: src/react/affordances.tsx:272 (AffordanceLayer)
- scenario: Arm a strip reveal, then disable `overshoot: 'hide'` in the store during the release event's earlier window capture handler. The committed button still exists when the release watcher runs. Its guard checks the child still has the same parent and the parent is unlocked, so the pane shows even though the live strategy no longer offers a reveal. Release should validate the live reveal before changing visibility.
- evidence: read
- severity: medium
- fix: src/react/Container.tsx, src/react/presets/zone/ZoneShell.tsx, src/react/presets/panel/PanelShell.tsx
- size: function
- cause: commit checks ownership and arrange lock without checking live affordance validity
- confidence: sure

## A drag inside a shadow root can be mistaken for an outside click
- where: src/react/focus/FocusProvider.tsx:126 (FocusProvider)
- scenario: Put the layout inside a shadow root, focus a pane, and use a grip inside that layout to drag the pane into another parent. The document pointer listener sees the shadow host as the retargeted press target. If taking the focused wrapper out for the drag fires focusout to the body or with no related target, the provider treats the press as outside, clears caret ownership, and skips restoring focus after the drop. It should determine whether the press passed through the layout using its composed event path.
- evidence: read
- severity: medium
- size: line
- cause: outside-press detection uses the retargeted event target
- confidence: likely

## A zoomed root retains the translation that positioned it before zoom
- where: src/react/Workspace.tsx:436 (WorkspaceRoot)
- scenario: A host positions a root with inline `transform: 'translateX(24px)'`. On zoom, WorkspaceRoot gives it the full measured frame but also keeps the translation. The root starts 24px inside the workspace and hangs 24px past the far edge instead of covering the measured frame.
- evidence: read
- severity: medium
- size: function
- cause: zoom framing ignores the root's retained transform
- confidence: sure

## A suspended render can reorder a pressed handle on the next commit
- where: src/react/affordances.tsx:160 (AffordanceLayer)
- scenario: Press handle A while A and B are rendered. Start a transition that removes A but suspends in another part of the tree, leaving the current DOM intact. The trial render writes a first-seen map containing only B. An urgent update with both handles now orders B before A, so React can move the pressed DOM element and invalidate the capture the stable ordering is intended to keep.
- evidence: read
- severity: medium
- size: function
- cause: an uncommitted render mutates the persistent handle order
- confidence: likely

## A reveal stops showing its armed state when pointer capture is lost
- where: src/react/RevealHandle.tsx:225 (onPointerMove)
- scenario: Start a reveal where WebKit's overlay scrollbar takes capture, as the release fallback anticipates, and pull beyond the handle. While the pointer is outside, the button sees no moves and shows no armed indicator or live announcement. The window listener only samples the final position, so the pane can open on release despite the absence of the promised confirmation feedback. Moves and release should both be tracked for that pointer while capture is unavailable.
- evidence: read
- severity: low
- size: function
- cause: only the release is tracked outside the button
- confidence: likely

## Files read

src/react/RevealHandle.tsx
src/react/Workspace.tsx
src/react/affordance-hit.ts
src/react/affordances.tsx
src/react/focus/FocusProvider.tsx
src/react/focus/domFocusAdapter.ts
src/react/focus/useFlowGeometry.ts
src/react/focus/useGeometrySource.ts

<!-- done: 11 findings, files read: 8 -->
