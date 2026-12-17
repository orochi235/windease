## Max-content measurement can reverse the inline width cascade
- where: src/container-host/dom.ts:53 (maxContentWidth)
- scenario: An observed horizontal element has inline declarations `inline-size: 300px; width: 180px` in that order. Temporary overrides leave both declarations present, and restoring physical then logical declarations can reorder them in the inline style declaration block. The logical declaration can then win, changing the observed box from 180px to 300px after a read intended to preserve it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: CSS declarations restored without preserving cascade order
- confidence: likely

## A stationary pointer can remain active outside a rotated container
- where: src/container-host/dom.ts:260 (observePointer)
- scenario: A hover-driven container rotates while a descendant holds pointer capture. Its screen-aligned bounding box can still contain the pointer when the rotated element no longer does. The frame loop reports an out-of-box layout point to the strategy instead of clearing the pointer.
- evidence: read
- severity: medium
- fix: src/container-host/dom.ts, src/view-dom.ts
- size: function
- cause: containment checked against axis-aligned bounds before inverse projection
- confidence: sure

## Insertion previews consult collapse policies with the pre-drop tree
- where: src/container-host/compute.ts:121 (compute)
- scenario: A collapse policy uses `getNode(parentId).container.childOrder.length` to hold empty groups at 24px in a populated destination and 48px in a one-pane destination. Drag a visible empty group into a strip with one pane. The host builds the arriving item's collapse value before the strip's full projection and passes it as an explicit insertion item, so the group previews at 48px and drops at 24px. Grid's fast path also supplies ordinary records for existing empty panes, so those panes can have the same preview-to-drop discrepancy.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/container-host/inputs.ts, src/layout-node-adapter.ts
- size: design
- cause: preview items and collapse invalidation use different prospective records
- confidence: sure

## A reused split request can leave stale geometry after a nested config change
- where: src/container-host/inputs.ts:97 (setPreview)
- scenario: A custom strip strategy reads a nested `divider.gap` option passed through split config. Submit a split preview, read the layout, then update the gap in the same config bag and submit it again at the same point. The previous preview shares the nested bag, so the equality check treats the changed gap as already received and returns the old geometry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shallow snapshot of the split configuration
- confidence: sure

## An explicit preview item can throw when it carries in-memory node metadata
- where: src/container-host/inputs.ts:94 (setPreview)
- scenario: An in-memory custom strategy reads a pane's metadata callback as an intrinsic sizing function. The node metadata type only requires JSON-safe values for JSON persistence. Laying out the pane works with the regular node projection, but supplying `nodeToLayoutItem(node)` as the explicit incoming item to `setPreview` throws `DataCloneError`.
- evidence: read
- severity: low
- fix: src/container-host/inputs.ts, src/layout-types.ts
- size: design
- cause: structured cloning imposes an undeclared restriction on preview item metadata
- confidence: sure

## Max-content width can go stale when an ancestor changes inherited typography
- where: src/container-host/dom.ts:210 (observeNatural)
- scenario: A capped, content-width pane wraps its text into two lines at a fixed line height. A class change on the theme wrapper changes inherited letter spacing, leaving the wrapped width and two-line height unchanged. The subtree mutation observer never sees the wrapper's class, and the content box does not resize. A drop preview into a wider container still uses the old unwrapped width from the source host.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: intrinsic width invalidation observes only the measured subtree and its constrained box
- confidence: sure

## Editing the returned view mutates a published layout without notification
- where: src/container-host/host.ts:183 (ContainerHost.view)
- scenario: A headless zoom control reads `const next = host.view()`, increments `next.scale`, and submits it with `setView(next)`. The return type permits the edit, but with the default view it throws because the identity object is frozen. After an explicit view has been set, it edits the host and the published layout snapshot in place, so `setView` sees equal fields, sends no notification, and can even miss a validation failure.
- evidence: read
- severity: medium
- fix: src/container-host/host.ts, src/container-host/types.ts
- size: design
- cause: mutable public type for shared view state
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts

<!-- done: 7 findings, files read: 5 -->
