## Nested max-content measurements can trap the browser in mutation-observer callbacks
- where: src/container-host/dom.ts:201 (observeNatural)
- scenario: Mount a content-width pane whose contents include another content-width pane, with both measurement elements in the same DOM subtree. The outer observer watches the inner element through its subtree, and the inner observer watches the outer element's style through its ancestor subscriptions. Once both have reported a size, either remeasurement temporarily edits and restores its own style and clears only its own observer's records. That wakes the other observer, whose measurement wakes the first again. The loop continues even when the measured widths stay the same, because the style edits precede writeNatural's equality check.
- evidence: read
- severity: high
- fix: src/container-host/dom.ts
- size: design
- cause: temporary measurement mutations reach other measurement observers
- confidence: sure

## A split preview collapses an empty pane that the active drag keeps open
- where: src/container-host/outcome-preview.ts:195 (previewLayout)
- scenario: Drag a pane onto the edge of an empty container with a collapse policy that opens it while dragging. When the trial wraps those two panes in a new strip, the outer layout receives the active drag but the strip's inner layout omits it. The policy receives no drag for the empty pane and can give it its collapsed extent inside the preview even though the same trial laid out with the active drag keeps it open. Changing the drag answer for an inner pane also escapes collapseKey's direct-child check.
- evidence: read
- severity: medium
- fix: src/container-host/inputs.ts
- size: function
- cause: flattened wrapper children miss drag context and collapse tracking
- confidence: sure

## A sticky pane scrolls away while its slot shows a split preview
- where: src/container-host/outcome-preview.ts:255 (previewLayout)
- scenario: In a scrolled strip with overflowMode 'scroll', split onto a leading pane with placement.sticky=true. The trial gives the new group the pane's sticky placement. Preview flattening emits rects under both original pane IDs, then keyed drops the sticky entry because the group has no element of its own. The renderer positions both halves at their unscrolled rects, and the preview can jump out of view until the drop commits. The two halves should follow the sticky group's movement together.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: wrapper sticky geometry is discarded during flattening
- confidence: sure

## A strategy's normal-layout verdict can turn off a visible split preview
- where: src/container-host/compute.ts:61 (compute)
- scenario: Use an outer strategy that returns isPreview=false on ordinary layouts, as src/react/stories/CustomStrategy.stories.tsx does, and enable split drops onto its children. The source is inside the prospective strip, so the outer strategy is called without a preview input, and returns false. Flattening places both halves including the source, but compute retains the outer strategy's false verdict. React therefore sees split geometry with its preview flag off and suppresses the corresponding preview treatment.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: outer strategy verdict applied to a flattened inner preview
- confidence: sure

## The host accepts strategy preview fields it silently ignores
- where: src/container-host/host.ts:193 (setPreview)
- scenario: A caller following LayoutPreview's insertItem description passes incoming layout data when asking the host to preview a registered pane, for example an explicit preferred size or span. The trial uses the pane's store record instead. Passing insertItem for an item without a store record gives no preview at all. LayoutPreview also accepts insertOrder although the host settles order itself. The host's request type should only accept fields that affect its trial.
- evidence: read
- severity: low
- fix: src/layout-types.ts, src/container-host/inputs.ts, src/dnd/hand-preview.ts, src/react/dnd/useDropPreview.ts, src/react/useContainerLayout.ts
- size: design
- cause: one type serves both host requests and strategy layout inputs
- confidence: sure

## A split preview keeps the displaced layout when its source wrapper cannot place the source
- where: src/container-host/outcome-preview.ts:202 (previewLayout)
- scenario: Configure drop.wrap to put the source in a shelf with overflowMode 'unplaced'. Split a pane with preferred height 200px into a 160px-high slot shared with the target. The inner strip can allocate both panes, then the shelf rejects the 200px item in its smaller box. The recursive projection discards that rejection because the shelf is not the split strategy. The host publishes the target's displaced rectangle with no source rectangle and isPreview=false. The incomplete split should fall back to the current layout, as it does when the strip itself rejects a pane.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: split completeness check stops at strip wrappers
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 6 findings, files read: 6 -->
