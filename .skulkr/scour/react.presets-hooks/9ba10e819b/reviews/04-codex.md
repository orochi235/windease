## Changing a Zone's viewport or fit can remount every descendant
- where: src/react/presets.tsx:748 (ZoneShell)
- scenario: Render a Zone with a strategy and an iframe or stateful Panel, then supply a viewport for the first time to switch from measured to explicit dimensions. The frame appears around the previously unframed shell, replacing the subtree and resetting its state or reloading its iframe. Removing the last of viewport and fit has the same effect. Changing how the zone is sized should preserve the mounted panes.
- evidence: read
- severity: medium
- size: function
- cause: conditional frame changes JSX ancestry
- confidence: sure

## Changing whether a Panel hosts layout remounts its child panes
- where: src/react/presets.tsx:411 (PanelShell)
- scenario: Start with a Panel hosting nested Panels through a registered container strategy, then switch that strategy to one absent from the registry and back. Alternatively, toggle the optional container prop off and on after the capability has been created. Its descendants lose and regain both their measurement wrapper and placement wrapper, resetting local state and reloading iframe content even though the outer PanelShell stays mounted.
- evidence: read
- severity: medium
- size: function
- cause: layout mode controls descendant wrapper presence
- confidence: sure

## A Zone switching from CSS flow to a named strategy remounts its panes
- where: src/react/presets.tsx:640 (ZoneShell)
- scenario: Start with a Zone declared with hints.render set to flow and no strategyId, then remove the flow hint and set strategyId to a registered grid. Its children go from direct shells to shells under AbsoluteWrapper and MeasuredContent, so stateful content resets. preserveChildBoxes only preserves the wrappers across mode changes when the old render already declared a strategyId.
- evidence: read
- severity: medium
- size: design
- cause: wrapper preservation follows current strategy prop
- confidence: sure

## A panned Zone inside CSS flow publishes its pan twice
- where: src/react/focus/usePublishGeometry.ts:171 (usePublishGeometry)
- scenario: Put a placed Zone with `view={{ x: 40, y: 0, scale: 1 }}` inside a flow Zone. The flow parent's DOM harvest measures the inner Zone's already-translated border box. The inner Zone adds 40 again when publishing its children, so directional navigation compares those children 40 pixels to the right of their drawn positions.
- evidence: read
- severity: medium
- size: function
- cause: measured and strategy-supplied origins treated as the same kind
- confidence: sure

## Preset container borders shift the drawn children without shifting focus geometry
- where: src/react/focus/usePublishGeometry.ts:175 (usePublishGeometry)
- scenario: Promote a styled Panel to a container or put a border on a Zone. Absolute descendants are positioned from the shell's padding edge, while the measured shell origin or its parent's published slot starts at the border edge. The published child rect omits that offset, so a bordered pane or nested card can score differently from what its screen position warrants.
- evidence: read
- severity: low
- size: function
- cause: border-box origin used for padding-box placements
- confidence: sure

## Render-time pinning can reject a valid index before later JSX siblings register
- where: src/react/presets.tsx:795 (makeReconciler)
- scenario: A Zone renders two Panels, with the first declaring pinned={1} to hold the second slot. The first Panel's mount reconcile runs before React renders its sibling, so Store.setPinned sees length 1 and throws PinIndexError. Index 1 is valid for the declared sibling set and works if the same pin is applied after mounting.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts
- size: design
- cause: pin reconciled against a partially registered sibling set
- confidence: sure

## A root Zone silently ignores the forbidden pinned key in placement
- where: src/react/presets.tsx:791 (makeReconciler)
- scenario: Give a root Zone placement={{ pinned: 0 }}. The membership guard skips reconcilePlacement, which owns the validation, so the documented error for using the generic placement bag never occurs. The same declaration throws as soon as the Zone is nested.
- evidence: read
- severity: low
- size: line
- cause: membership guard skips prop validation
- confidence: sure

## Imperative content-sized children can remain unplaced without ever being measured
- where: src/react/presets.tsx:690 (ZoneShell)
- scenario: Use renderImperative with a shelf strategy and register a visible child with hints.sizing requesting content size and no preferredSize. Shelf withholds an item until it has a natural size, but Zone skips the child before rendering its MeasuredContent. Its ordinary text or image content never gets a measurement, so the item remains unplaced.
- evidence: read
- severity: medium
- size: design
- cause: observer mount depends on an existing placement
- confidence: sure

## A flow preset can use the old strategy axis for its drop insertion index
- where: src/react/presets.tsx:907 (PresetShell)
- scenario: Switch a Zone from a horizontal strip with config.axis set to x to a vertical CSS flow list, retaining the strategy config for when layout switches back. The shell still forwards axis x alongside isFlow. useDropIntentTarget prefers that explicit axis over axisFromRects, so pointer movement down rows compares their horizontal midpoints and repeatedly chooses the same insertion slot.
- evidence: read
- severity: medium
- size: line
- cause: strategy axis forwarded in CSS flow
- confidence: sure

## Scrolling a CSS-flow Zone leaves its focus geometry at the old positions
- where: src/react/presets.tsx:928 (PresetShell)
- scenario: Make a flow Zone a fixed-height overflow:auto list and scroll it while another Zone sits beside it. The root shell's rectangle stays fixed, the child elements do not resize, and useFlowGeometry gets no scroll signal. The registry retains pre-scroll row positions, so directional navigation between the two zones can select the wrong row.
- evidence: read
- severity: medium
- fix: src/react/focus/useFlowGeometry.ts
- size: function
- cause: flow measurement has no scroll invalidation
- confidence: sure

## An imperative pane lacks the warning that releasing its armed seam will close it
- where: src/react/presets.tsx:1168 (AbsoluteWrapper)
- scenario: Render imperative strip children with Zone renderImperative and enable neighbor resize with overshoot destroy. Push a gutter past a pane's floor. The gutter arms, but the imperative pane's data-node wrapper never receives data-bury-armed, so the documented hatch on the pane never appears before the destructive release. JSX Panels in the same Zone receive it.
- evidence: read
- severity: medium
- size: function
- cause: imperative chrome skips the shared arm context
- confidence: sure

## Removing one of two root renderers can erase the surviving renderer's origin
- where: src/react/focus/usePublishGeometry.ts:86 (usePublishGeometry)
- scenario: Render two Containers for the same registered root id, as the duplicate-root geometry test does. Remove the renderer whose rect was written last. Cleanup deletes the shared entry, and the remaining renderer's unchanged DOM rect matches its cached write, so it never restores the entry while it stays in the same position. Its children then publish from zero instead of the surviving element's location.
- evidence: read
- severity: medium
- size: design
- cause: per-renderer write cache has no surviving-owner handoff
- confidence: sure

## A root's resize observer can stay attached to a detached shell after adding a frame
- where: src/react/focus/usePublishGeometry.ts:126 (usePublishGeometry)
- scenario: Add fit and a viewport to an existing root Zone. The frame construction replaces the element held by the stable ref. The root's every-commit measurement reads the new element once, but the observer effect still watches the detached old element. A later layout-only resize of the new shell cannot trigger the root measurement through that observer.
- evidence: read
- severity: low
- size: function
- cause: observer follows ref identity instead of its element
- confidence: sure

## The selector hook understates what an unstable snapshot does
- where: src/react/hooks.ts:58 (useNodeSelector)
- scenario: The hot-path guide shows `useNodeSelector(id, (n) => ({ ...n.meta }))` and describes fresh objects as re-rendering on mutations. React reads snapshots repeatedly even without a write. Since this selector allocates on every read of the same node, the hook can hit the maximum update depth on mount.
- evidence: read
- severity: medium
- fix: src/guide/10-06-hot-paths.stories.mdx
- size: function
- cause: selector output is used directly as the external-store snapshot
- confidence: sure

## A content-sized preset Panel loses space to its own border
- where: src/react/measure.tsx:31 (MeasuredContent)
- scenario: In a strip with spare space, give a default-styled Panel `hints={{ sizing: { h: 'content' } }}` and a fixed-height child. The measurement sent to layout reports the inner child's height. The resulting Panel is a border-box with a one-pixel border on each side and overflow hidden, so its available content height is two pixels less than the reported height and the bottom of the child is clipped. The same mismatch on width clips content requesting its intrinsic width.
- evidence: read
- severity: low
- fix: src/react/presets.tsx
- size: function
- cause: inner measurement omits shell chrome
- confidence: sure


## Updating Zone kind changes the CSS chrome while the store keeps the old kind
- where: src/react/presets.tsx:735 (ZoneShell)
- scenario: Rerender the same Zone from kind="zone" to kind="group". The shell switches classes immediately, but the factory is the only writer of node.kind. ChromeMap and a drop target configured with accepts.kinds still classify the node as a zone. The prop describes one label that drives both the wrapper and dispatch.
- evidence: read
- severity: low
- fix: src/store.ts
- size: design
- cause: current kind prop used by chrome but only initial kind written to store
- confidence: sure

## Files read

src/react/focus/usePublishGeometry.ts
src/react/hooks.ts
src/react/index.ts
src/react/measure.tsx
src/react/presets.tsx

<!-- done: 16 findings, files read: 5 -->
