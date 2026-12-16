## A collapse policy sees the incoming pane in its old parent during a drop
- where: src/collapse.ts:127 (resolveCollapseFor)
- scenario: Drag an empty container from one strip into another. A collapse policy uses its supplied getNode(id) to read the pane's membership, or getNode(parentId) to count siblings in the receiving strip. On preview and strategy admission, parentId names the receiving strip, but the returned pane still belongs to the source and the receiving strip's childOrder omits the arrival. The policy can choose a different extent from the one it chooses after the same drop commits.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts, src/dnd/DragEngine/accept/prospective.ts
- size: design
- cause: prospective parent supplied without the corresponding arrival records
- confidence: sure

## Reading the receiving parent in a collapse policy makes drop admission quadratic
- where: src/collapse.ts:141 (resolveCollapseFor)
- scenario: A strip with maxItems contains N empty nested panes. Its collapse policy reads getNode(parentId)?.container?.config to choose an extent based on the receiving strip's axis. Drag in a pane from a different strip. Admission asks about each empty pane and each parent lookup scans the same N-entry childOrder for the departing ID, which is absent. Even with a constant-time policy and no coalescence, a pointermove spends O(N²) on the collapse projection.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts
- size: design
- cause: departure filtering repeated for each policy call
- confidence: sure

## Grid drop configuration accepts strict fit without enabling the check
- where: src/container-config.ts:43 (DropConfig)
- scenario: Set a grid's drop config to { fit: 'refuse' }, or keep fit while toggling cell to false. The type accepts both and the fit field promises to require a valid cell and enough room for the requested span. Both React container paths skip cell resolution unless cell is true or 'displace', so a regular insertion can still land without any cell or span check. The type should require an enabled cell mode for strict fit, or the implementation should make fit enable it.
- evidence: read
- severity: medium
- fix: src/layout/grid/config.ts, src/react/Container.tsx, src/react/presets/shell/PresetShell.tsx
- size: design
- cause: fit and cell mode are declared independently
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 3 findings, files read: 6 -->
