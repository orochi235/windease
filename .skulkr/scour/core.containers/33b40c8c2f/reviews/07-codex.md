## Published collapse resolution stops collapsing a container before its removal publishes
- where: src/collapse.ts:99 (resolveCollapseFor)
- scenario: Enable publication throttling with a notification delay, show an empty parented strip pane under collapse(), and flush the published tree. Unregister the pane and resolve collapse before the removal publishes. The published parent and pane are still available to layout, but the missing truth record makes resolveCollapse return null, so a layout recomputed during the delay can expand the departing pane. The published resolver should keep using the published membership until the removal publishes.
- evidence: read
- severity: medium
- size: line
- cause: mixed truth and published reads
- confidence: sure

## The constructor accepts a placement pin that prevents registration
- where: src/constructors.ts:37 (CreateNodeInput)
- scenario: Create a child with a valid parentId and placement: { pinned: 0 }. The call typechecks and creates a Node, but passing that Node to registerNode as documented throws pinned-reserved before mounting it. Direct construction input should reject the reserved key and point callers toward setPinned after registration.
- evidence: read
- severity: low
- size: design
- cause: placement input type admits a store-managed key
- confidence: sure

## The drop config accepts a required-fit rule with cell targeting disabled
- where: src/container-config.ts:43 (DropConfig)
- scenario: Give a grid drop: { fit: 'refuse' } to prevent landing a dragged span that would be clipped. This is a valid DropConfig, but both Container and PresetShell only forward requireCell when cell is true or 'displace'. A regular index drop can go through. The type should require an enabled cell mode when fit is supplied.
- evidence: read
- severity: low
- size: design
- cause: fit is independent of the cell mode in the input type
- confidence: sure

## Files read

src/child-sort.ts
src/close.ts
src/collapse.ts
src/constructors.ts
src/container-config.ts

The frozen commit has no file at `src/container-host.ts`.

<!-- done: 3 findings, files read: 5 -->
