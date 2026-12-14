## Removing a measured element can leave its old viewport published indefinitely
- where: src/react/useContainerLayout.ts:191 (useContainerLayout)
- scenario: A component calls useContainerLayout with a ref passed to a child that conditionally renders its measurement div using local state. After a nonzero measurement, the child removes the div and clears the ref without rerendering the hook owner. The detachment observer can unbind the removed div, but the null-viewport check only runs after an owner render; unbinding the host observer does not clear the viewport or schedule one. The hook can keep publishing placements at the removed element's size instead of clearing the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport reset is separate from element teardown
- confidence: sure

## A preset silently loses its binding when a replacement store has a duplicate id
- where: src/react/useNodeBinding.ts:230 (useNodeBinding)
- scenario: Compose a store provider with the exported Context.Provider and switch its value from store A to store B while keeping a Zone mounted. If store B already has another JSX Zone with the same id, registration waits for that owner. The mounted flag still reflects the successful registration in store A, so the layout effect skips the duplicate error and returns on the owner mismatch. The two Zone shells can now address the same node even though mounting them directly together is rejected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mounted state survives a change of store
- confidence: sure

## A recovered pin can throw before a new sibling in the same commit registers
- where: src/react/useNodeBinding.ts:189 (useNodeBinding)
- scenario: Render a Zone and two separate sibling Panels targeting it by parentId, with the first Panel pinned at index 1. In one commit, change the Zone's key and replace the second Panel with a new Panel rendered after the Zone. The surviving pinned Panel waits for the Zone to register again. The Zone drains that wait group and applies the pin in its own insertion effect while the new Panel has yet to run its insertion effect. The pin fails against a one-child order, and the surviving Panel throws the recorded error in its layout effect even though slot 1 exists by then.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recovered pins run before the full insertion phase finishes
- confidence: sure

## A ref that first attaches in a child-only commit is never observed
- where: src/react/useContainerLayout.ts:113 (useElementBinding)
- scenario: Call useContainerLayout with a stable object ref passed to a viewport child. The child initially renders a loading placeholder, then mounts the measured div with its own state update. The hook owner's layout effect initially sees null and installs no observer. The child-only commit changes ref.current without rerunning that effect, so the viewport can stay null indefinitely and the container never lays out.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ref attachment is only detected by an owner commit or a previous element's resize
- confidence: sure

## A default Zone clips the negative overflow its scroll wrapper is meant to reveal
- where: src/react/useContainerLayout.ts:436 (scrollExtentStyle)
- scenario: Put a desktop Zone with scrollRef inside an overflow-auto wrapper and place a window at x = -40 with overflowMode set to scroll. The generated margin moves the Zone's origin 40 pixels right, but the default Zone still clips at its own left edge. Scrolling to zero exposes blank margin while the negative part of the window stays clipped.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx
- size: function
- cause: near-edge overflow is moved outside the Zone's clipping box
- confidence: sure

## Saved preset nodes retain JSX owners that do not exist in the destination store
- where: src/react/useNodeBinding.ts:175 (useNodeBinding)
- scenario: Save a subtree containing a JSX Panel with serialize, then graft it into a different store under a Zone using renderImperative, without mounting the original Panel JSX there. Serialization and snapshot reconstruction copy the owner marker because it is node metadata. The destination Zone skips the grafted Panel as JSX-owned, so it never draws even though the new store has no binding for it.
- evidence: read
- severity: medium
- fix: src/react/presets/zone/ZoneShell.tsx, src/snapshot/serialize.ts, src/snapshot/build-node.ts
- size: design
- cause: runtime JSX ownership is persisted as node metadata
- confidence: sure

## An unmounted custom seam can still commit before passive cleanup cancels it
- where: src/react/useGesture.ts:50 (useGesture)
- scenario: A custom seam arms a pane and exposes the Gesture to a host that handles release. The host hides the seam and processes a pending release from a layout effect in that same commit. The seam has already unmounted, but its passive cleanup has not called cancel, so release can still commit the armed action.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unmount cancellation is deferred to the passive phase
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

<!-- done: 7 findings, files read: 8 -->
