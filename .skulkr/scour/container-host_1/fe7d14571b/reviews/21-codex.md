## Flattened split previews publish absolute far edges as excess overflow
- where: src/container-host/outcome-preview.ts:365 (previewLayout)
- scenario: A split wrapper inside a 600px-wide host has a pane that ends at x=640 in host coordinates → the preview reports overflow.w of 640 even though the overflow contract calls for 40 extra pixels. If the host already has right overflow, the code also compares that excess directly against absolute pane edges, so even a flattened pane wholly inside the viewport can enlarge the preview's scroll area.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mixed absolute edges and excess extents
- confidence: sure

## Reparenting a measured element can leave max-content observation on its old ancestors
- where: src/container-host/dom.ts:228 (observeNatural)
- scenario: Move a measured element into a different wrapper, then let another max-content measurement drain the mutation records before delivery → the queued callback remeasures once but leaves the ancestry subscriptions on the old wrapper. A later class change on the new wrapper that changes font metrics while the element's constrained content box stays the same leaves the reported unwrapped width stale.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drained callback skips ancestry reconciliation
- confidence: sure

## A filtered host can keep a promoted pane collapsed after drag acceptance changes
- where: src/container-host/inputs.ts:153 (collapseKey)
- scenario: Use a host filter that includes group SIDE but excludes its child SURVIVOR by ID, then preview dragging SIDE's other child out so auto-unsplit promotes the empty container SURVIVOR. The preview draws the survivor as SIDE and applies the filter to SIDE. When setDrag changes whether SURVIVOR accepts the drag, collapseKey applies the filter to SURVIVOR instead and omits its extent both times, so the drawn pane stays collapsed until some other input invalidates layout.
- evidence: read
- severity: medium
- fix: src/container-host/outcome-preview.ts
- size: function
- cause: inconsistent filtering of promoted preview panes
- confidence: sure

## Files read

src/container-host/compute.ts
src/container-host/dom.ts
src/container-host/host.ts
src/container-host/index.ts
src/container-host/inputs.ts
src/container-host/outcome-preview.ts

<!-- done: 3 findings, files read: 6 -->
