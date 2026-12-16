## Separate child commits can reverse a preset's declared sibling order
- where: src/react/ParentContext.tsx:58 (settleReports)
- scenario: A flow Zone renders sibling Panels A then B in separate stateful components. An event flushes a B-only update and then an A-only update with two flushSync calls, without moving either JSX child. Both layout-effect reports share the same pending microtask. The registry rewrites its committed order to B, A, and the Zone reconciles the store to that order. The layout-effect order within one commit can represent JSX order, but the order of these two commits cannot.
- evidence: read
- severity: medium
- fix: src/react/useNodeBinding.ts, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: report batches span separate commits
- confidence: sure

## A placed Container can leave a raised pane painted underneath an equal-depth sibling
- where: src/react/Container.tsx:643 (StoreContainer)
- scenario: Two overlapping panes use the same strategy depth, such as a zero-depth custom layout with raise set to click. Clicking the exposed portion of the lower pane updates childOrder, but firstSeen keeps the original DOM order and the wrappers still have equal CSS depth. The sibling continues to paint above the raised pane. Preset wrappers separately derive CSS depth for equal-depth placements.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stable DOM slots without a paint-order tie break
- confidence: sure

## A keyboard hide gesture can use the size snapshot of a different seam
- where: src/react/AffordanceHandle.tsx:563 (onKeyDown)
- scenario: Start resizing A and B with the keyboard in a neighbor-mode strip with overshoot set to hide. While the seam after A still has focus, insert a new pane C between A and B. The handle keeps the same key, resize-x-A, and its keyboard gesture is still active. Keep pressing toward C's floor and confirm with Enter. The hide uses the snapshot from before C existed, so C's resized extent is left behind and C reopens at its reduced size. The pointer path cancels when those same participants change.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard gesture lacks participant identity
- confidence: sure

## Incremental strip overshoot can disappear while layout notifications are throttled
- where: src/react/AffordanceHandle.tsx:246 (advanceBury)
- scenario: Under a Store notification delay, drag a neighbor-mode hide seam that last published 20 pixels from its limit. Move 5 pixels at a time past the limit and farther than the configured overshoot threshold before the next publication. The live resize clamps at the floor, but each sample is tested against the same published 20 pixels of remaining travel, so no excess is accumulated and release leaves the pane visible.
- evidence: read
- severity: medium
- fix: src/react/useContainerLayout.ts, src/container-host/strategy-calls.ts
- size: function
- cause: each delta subtracts stale distance to the clamp
- confidence: sure

## Declarative Container drops the paint rank of its flow children
- where: src/react/Container.tsx:323 (DeclarativeContainer)
- scenario: Render two overlapping Panels as JSX children of a Container whose store parent declares hints.render as flow and config.raise as click. Clicking the lower panel updates its placement.rank, but the declarative scope supplies no flowDepth, so the preset shells never apply the new z-index and the lower panel stays underneath.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declarative flow scope omits paint depth
- confidence: sure

## A dormant strip axis steers drops in a CSS-flow Container
- where: src/react/Container.tsx:493 (StoreContainer)
- scenario: Switch a horizontal strip to hints.render flow and lay the same panes out as a CSS flex column. The stored strip config still says axis x. Container forwards that axis to the drop resolver, which chooses it before inspecting CSS, so moving vertically between panes does not select the expected insertion seam. Preset flow zones ignore a dormant strategy's axis.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: placed strategy axis forwarded in flow mode
- confidence: sure

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 6 findings, files read: 6 -->
