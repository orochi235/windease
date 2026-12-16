## A seam gesture can commit old sizes after the viewport changes at transaction begin
- where: src/container-host/placement.ts:161 (applyPlacements)
- scenario: Drag a neighbor-resize seam in a 400px strip with two 200px fill panes. A transaction.begin listener synchronously changes the headless viewport to 600px. The writer still uses the 400px layout and can fix the panes at 250px and 150px, leaving their combined extent at 400px. The gesture should be recomputed for the new viewport or discarded.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: proposal freshness excludes layout inputs
- confidence: sure

## A custom gesture can resize children of an arrange-locked container
- where: src/container-host/placement.ts:76 (writePlacement)
- scenario: A headless custom handle uses the public host.writePlacement(child, { size: { w: 240 } }, handleId) entry point. Lock the parent with { arrange: true } during the drag. The next write still changes the unlocked child's size or calls its placement owner. The built-in dispatch path refuses the same resize under the parent lock.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: direct gesture writes omit the parent lock check
- confidence: sure

## Raising minimized desktop windows can swap their positions
- where: src/container-host/strategy-calls.ts:64 (holdRaisedPlacement)
- scenario: Use desktopStrategy() without an icon layout and set minimize to 'icon'. Minimize two implicitly positioned windows so both appear as shaded windows in the cascade. Calling store.raise on the first changes both windows' coordinates as well as their depth. The host excludes them from its holds because hasImplicitPosition classifies them as icons, even though the desktop actually places them in the cascade. Raising should preserve their drawn positions.
- evidence: read
- severity: medium
- fix: src/layout/desktop/strategy.ts, src/layout/desktop/layout.ts
- size: function
- cause: raise uses a different icon classification from layout
- confidence: sure

## Content-sized panes lose their measurement after in-place undo
- where: src/container-host/wire.ts:122 (wire)
- scenario: Undo via deserialize(store, snapshot) while a store-driven Container still shows the same keyed pane with content sizing. The unregister event disconnects its measurement observer and clears its natural size. React retains the same MeasuredContent instance when the snapshot restores the same ID and sizing mode. Its observer effect sees the same dependencies and never subscribes again, so the pane uses fallback geometry even as its content changes.
- evidence: read
- severity: medium
- fix: src/react/measure.tsx, src/react/Container.tsx
- size: function
- cause: observer lifetime follows node removal while binding lifetime follows React identity
- confidence: sure

## A drop preview keeps old geometry for the pane it would promote
- where: src/container-host/wire.ts:137 (wire)
- scenario: Drag one child of a two-child auto-unsplitting group into the outer strip. The preview replaces the group with its surviving child. While the preview is held, change the survivor's preferred width through store.setHints. The survivor is neither a direct child nor the drag source and the source ancestor records stay identical, so the preview stays cached at its previous geometry. The preview should use the survivor's current hints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: promoted child tracked only for natural measurement notifications
- confidence: sure

## A layout filter can stay stale after a child changes its pinning policy
- where: src/container-host/wire.ts:107 (wire)
- scenario: Construct an unthrottled headless host whose includeChild predicate selects child containers with allowsPinning enabled. Disable pinning on an empty child container. The child record changes and emits container.allowsPinningChanged, but the host ignores that event, the outer container's record is unchanged, and there are no pin-clearance events. The cached layout keeps placing the excluded child until an unrelated change invalidates it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invalidation misses a child container policy event
- confidence: sure

## A neighbor resize can apply half its proposal after a pane moves away
- where: src/container-host/placement.ts:215 (applyPlacements)
- scenario: Begin a neighbor resize with two 200px panes. In a transaction.begin listener, move the second pane into another container. The host skips its stale write and still fixes the first pane to the 250px computed for the old two-pane layout. The now-lone pane should keep its current layout or be resized against a fresh one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: non-atomic batch admits missing participants
- confidence: sure

## Removing a placement owner at transaction begin drops that pane's resize
- where: src/container-host/placement.ts:226 (applyPlacements)
- scenario: Resize a strip seam that proposes three size writes, with the first pane controlled and two panes uncontrolled. In transaction.begin, call the first pane's registration cleanup so it becomes uncontrolled. The two uncontrolled writes still land, but the first remains queued for the removed owner and is skipped. The host should either apply that pane's write through its current ownership or discard and recompute the batch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership is refreshed only for initially uncontrolled writes
- confidence: sure

## Commands and arrival hooks combine live children with stale collapse extents
- where: src/container-host/state.ts:124 (visibleItems)
- scenario: With throttling enabled, show the first child inside a previously empty collapsible group. Before publication, send a host command to the outer container whose strategy uses item.collapse to calculate available space. The outer command receives live child records and strategy state, but the group still has its published empty-container extent. A command that sizes or counts panes using that extent persists a result based on a different layout from live affordance dispatch.
- evidence: read
- severity: low
- fix: src/container-host/strategy-calls.ts
- size: function
- cause: truth callers use the published collapse resolver
- confidence: sure

## A combined affordance can overwrite newer strategy state from a placement listener
- where: src/container-host/strategy-calls.ts:290 (dispatchAffordance)
- scenario: A custom strategy uses the documented combination of a placement proposal and a reduce result. Its placement write emits node.placementChanged, and a listener issues a host command to change the same container's strategy state. The outer affordance then overwrites the command's newer state with the reduce result computed before the placement notification. The command's state should survive or the changes should be composed in event order.
- evidence: read
- severity: low
- fix: src/container-host/placement.ts
- size: function
- cause: deferred state commit checks strategy identity only
- confidence: sure

## Files read

src/container-host/placement.ts
src/container-host/state.ts
src/container-host/strategy-calls.ts
src/container-host/types.ts
src/container-host/wire.ts

<!-- done: 10 findings, files read: 5 -->
