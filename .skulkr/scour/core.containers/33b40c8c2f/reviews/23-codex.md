## Collapse policies see the old destination order while evaluating an incoming pane
- where: src/collapse.ts:141 (resolveCollapseFor)
- scenario: Drop an empty tool tray from another parent into a strip with one visible editor. A collapse policy uses input.parentId and input.getNode(parentId).container.childOrder to keep a lone pane open and give a tray beside other panes a 24px extent. Prospective evaluation passes the new parent ID but getNode still reports only the editor, so the policy keeps the tray open. After the drop the same policy sees both panes and collapses the tray. A custom canAccept that checks collapsed extents can consequently refuse a drop that would fit.
- evidence: read
- severity: medium
- fix: src/dnd/DragEngine/accept/prospective.ts, src/layout-node-adapter.ts
- size: design
- cause: projected reads model departures without modeling arrival membership and order
- confidence: sure

## DropConfig accepts a cell-fit requirement that can silently do nothing
- where: src/container-config.ts:43 (DropConfig)
- scenario: Set a grid container's config to `{ drop: { fit: 'refuse' } }` to require a valid cell with room for a dropped pane's span. Both React drop registrations forward that requirement only in the branch enabled by `cell: true` or `cell: 'displace'`. This valid typed configuration leaves ordinary insertion enabled without the fit requirement. The type can require a cell-selection mode whenever fit is supplied.
- evidence: read
- severity: low
- fix: src/container-config.ts
- size: design
- cause: independently optional fields encode a dependent option
- confidence: sure

## Collapse policy lookups still find wrappers that the drop removes
- where: src/collapse.ts:109 (resolveCollapseFor)
- scenario: A strip has an empty tools tray and a two-child autoUnsplit group. The tray's collapse policy reserves a rail while that group exists, using `input.getNode(groupId)`. Drag one of the group's children into the strip. Preview projects the survivor into the group's slot, but direct lookup still returns the group, so the rail stays in the preview and disappears after the drop. The reader similarly returns a record for an auto-pruned wrapper even after filtering its ID out of its parent's projected order.
- evidence: read
- severity: medium
- fix: src/collapse.ts, src/drop-departure.ts
- size: function
- cause: projection updates child-order links without projecting wrapper removal in node lookups
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts
src/drop-departure.ts

<!-- done: 3 findings, files read: 6 -->
