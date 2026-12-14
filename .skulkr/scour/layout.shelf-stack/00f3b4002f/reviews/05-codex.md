## A controlled placement callback can leave a hide gesture partially restored
- where: src/layout/seam-bury.ts:211 (commitBury)
- scenario: A strip with `overshoot: 'hide'` has an uncontrolled pane A followed by a controlled pane B. After resizing both, arm and release the hide. The restore writes A back, then invokes B's `onPlacementChange` inside the transaction. If that callback locks the victim's hide axis before returning, the later `hideNode` throws and leaves A restored while the victim stays visible. The hide and restoration should share one outcome even when a synchronous controller changes store permissions.
- evidence: read
- severity: medium
- fix: src/container-host/placement.ts
- size: design
- cause: controller runs between permission preflight and final mutation
- confidence: sure

## Reversing an armed seam can move it off the clamp while it still closes the pane
- where: src/layout/seam-bury.ts:76 (trackBury)
- scenario: At the max clamp of a neighbor seam with the default 24px threshold, take five outward keyboard steps of 8px to arm the close. Arrow back once. The handle dispatches a real 8px resize away from the clamp, but the tracker returns 32px of overshoot with the same pane still armed. Enter closes it even though arrowing back moved the seam off the floor and is documented to cancel.
- evidence: read
- severity: medium
- fix: src/react/AffordanceHandle.tsx
- size: function
- cause: reverse travel moves the seam and unwinds overshoot independently
- confidence: sure

## Split preview sizes the new group using the target child’s old slot
- where: src/layout/split-preview.ts:43 (splitPreviewPlacements)
- scenario: Drag a child from another container onto an item whose preferred width is 200px in a horizontal strip with `fill: false`, `defaultItemSize: 100` and ample room. The preview lays out the new pair inside the target's 200px slot. The committed group inherits placement but has no preferred width, so the parent gives it 100px and moves subsequent siblings. The preview should use the parent's prospective layout with the actual wrapper inputs.
- evidence: read
- severity: medium
- fix: src/container-host/compute.ts, src/layout-node-adapter.ts
- size: design
- cause: wrapper geometry assumed equal to target geometry
- confidence: sure

## Split preview drops placement data for strategies using the deprecated meta alias
- where: src/layout/split-preview.ts:37 (splitPreviewPlacements)
- scenario: Register a custom strip implementation under the split strategy key that uses `item.meta.priority` to choose a child's width. Give the onto-child a priority in its placement. The preview strips the entire alias, so the custom strategy ignores priority during hover. After `splitInto`, `nodeToLayoutItem` supplies the retained priority in both bags and the panes change size. Preview should expose the same alias of the cleaned placement bag as committed layout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cleanup removes the compatibility alias instead of refreshing it
- confidence: sure

## An empty sticky pane can clip a visible seam
- where: src/layout/sticky.ts:78 (clipUnderBand)
- scenario: In a horizontal scroll strip, set a sticky pane's fixed width to 0px, an extent that strip resizing itself writes. When it sticks at x=50, a headless host using `frozenBands` and `clipUnderBand` can get a full-height band of width zero inside a seam spanning x=48–52. The helper clips the seam's full height even though the pane covers no pixels. The React binding already skips empty occluders.
- evidence: read
- severity: low
- fix:
- size: line
- cause: overlap predicates accept empty bands
- confidence: sure

## Files read
src/layout/seam-bury.ts
src/layout/shelf.ts
src/layout/skyline.ts
src/layout/split-preview.ts
src/layout/stack.ts
src/layout/sticky.ts

<!-- done: 5 findings, files read: 6 -->
