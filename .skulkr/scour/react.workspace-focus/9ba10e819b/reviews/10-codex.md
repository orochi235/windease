## A ref populated by a descendant’s first render can stay unbound
- where: src/react/useContainerLayout.ts:103 (useElementBinding)
- scenario: A component calls the documented useContainerLayout hook and passes its viewport ref to a child that initially renders a loading placeholder. When that child finishes loading through its own state and mounts the measured element, the hook's component has no commit and the hook has no observer yet. The viewport can stay null and the layout empty. The same missed attachment affects the scroll, pointer, and fit bindings.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: post-commit ref polling requires an existing element or a render of the hook owner
- confidence: sure

## Removing a measured element can leave its viewport active
- where: src/react/useContainerLayout.ts:192 (useContainerLayout)
- scenario: An observed viewport is removed by a child updating its own state while the hook owner stays mounted. Even if the detach ResizeObserver callback runs, it only disconnects the old binding. The viewport reset runs in a component effect, so the host keeps laying out at the removed element's dimensions until another render happens to clear them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the observer teardown and viewport reset run on different paths
- confidence: sure

## Removing a zone can resurrect a panel that was dragged into it
- where: src/react/useNodeBinding.ts:212 (useNodeBinding)
- scenario: Declare a Panel in a persistent main Zone, drag it into a temporary worktree Zone, then unmount the worktree without rehome. The cascade removes the panel, but its JSX is still mounted in main, so recovery immediately registers a fresh panel under main using the factory. The README says panels dragged in from elsewhere are destroyed in this case. The same recovery intended to support a replacement parent also runs on permanent removal and across a move away from a declared parent.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: recovery selects all mounted descendants without checking which parent they are waiting to replace
- confidence: sure

## A zoomed workspace root can stay confined to its old grid area
- where: src/react/styles.css:190 (zoomed workspace root rule)
- scenario: Arrange WorkspaceRoot children in a CSS grid with explicit tracks and assign each root a named grid-area through its class. Zoom one root. An absolutely positioned grid child with explicit grid placement uses its assigned grid area as the containing block, so inset: 0 fills that area while the other roots disappear. Zoom should cover the workspace.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zoom retains grid placement
- confidence: sure

## A retained panel’s numeric pin can throw during a valid zone replacement
- where: src/react/useNodeBinding.ts:191 (useNodeBinding)
- scenario: Mount a keyed Zone followed by two separately rendered Panels that name it as their explicit parent. One panel is pinned at slot 1. In one commit, replace the Zone with a new key, retain the pinned panel, and replace the other panel with a new sibling farther down the JSX tree. When the replacement Zone registers, ready applies the recovered pin before the later sibling's insertion effect registers it. setPinned rejects slot 1 while there is only one child, and the retained panel throws the saved error in its layout effect even though the completed tree has two slots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recovered pins run before all sibling registrations in the commit
- confidence: sure

## A retained panel loses user state when its separately rendered zone is replaced
- where: src/react/useNodeBinding.ts:174 (useNodeBinding)
- scenario: In the supported keyed Zone replacement case with an explicitly parented Panel that stays mounted, first resize the panel through a seam or hide it through the store. The old Zone's teardown destroys the store record and recovery builds it from the props again. With no declared placement or hidden prop, the retained panel loses the user-written size and becomes visible again.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replacement recovery rebuilds the retained node from initial props
- confidence: sure

## An armed gesture can still commit after its component has been removed
- where: src/react/useGesture.ts:50 (useGesture)
- scenario: A custom seam uses the documented watchRelease window binding, releases that binding in onEnd, and is armed to close a panel. A commit removes the seam. A layout effect in the replacement UI dispatches the release event before passive cleanup, while the window binding and the armed Gesture are still live. The former seam can close the panel even though it was removed mid-drag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unmount cancellation waits for passive effect cleanup
- confidence: sure

## A viewport fit can retain the previous frame’s transform after the frame is detached
- where: src/react/useContainerLayout.ts:318 (useViewBinding)
- scenario: A fitted container loses its measured frame during a conditional render while the hook and its host survive. The element binding disconnects, but the fit branch only resets to identity if there is no observer factory, which stays present as long as fit and the designed size are still set. The host still exposes the scale and pan from the detached frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fit availability is tested against the factory rather than a live frame
- confidence: sure

## Files read

src/react/renderWrites.ts
src/react/resize-gesture.ts
src/react/strategies.tsx
src/react/styles.css
src/react/useContainerLayout.ts
src/react/useGesture.ts
src/react/useNodeBinding.ts
src/react/useSettle.ts

<!-- done: 8 findings, files read: 8 -->
