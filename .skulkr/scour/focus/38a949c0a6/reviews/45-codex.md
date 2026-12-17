## Headless navigation can select an off-page pane using stale rectangles
- where: src/focus/navigable.ts:46 (isOpenPane)
- scenario: Run an assigned page strategy with runStrategyForContainer and keep its current rectangles as a GeometrySource. Update the page state before replacing the rectangles. Navigation can still return an old-page pane because the parent has no attached host and is not a stack, so the code skips shownChildren. The attached-host path checks the current page and excludes the same pane.
- evidence: read
- severity: medium
- size: function
- cause: strategy visibility is gated on host attachment or stack identity
- confidence: sure

## Headless succession drops the layout inputs it needs to skip panes that do not fit
- where: src/focus/strategy-visibility.ts:217 (shownChildren)
- scenario: A headless host runs a column strategy through runStrategyForContainer with a 100px-high viewport, overflowMode unplaced, and children Editor, a 180px-tall Inspector, and a 40px-tall Search. Close Editor. With no ContainerHost, the known column strategy has no shownChildren hook and shownChildren never runs layout. Succession chooses the unplaced Inspector ahead of Search. The same setup with ContainerHost chooses Search.
- evidence: read
- severity: medium
- fix: src/layout-node-adapter.ts
- size: design
- cause: headless registration remembers only the strategy object
- confidence: sure

## A batch move omits newly placed peers from the spoken position
- where: src/focus/announcer.ts:118 (bindAnnouncer)
- scenario: Source is a strip with maxItems 1 and children Editor and Logs in that order. Move both to a destination with room for both and an already measured Notes pane. Before geometry republishes, Logs has no rectangle. The destination projection admits all three, but the move listener only tracks the focused Editor and the geometry filter drops Logs from the spoken total.
- evidence: read
- severity: medium
- size: function
- cause: the geometry exception applies only to the focused arrival
- confidence: sure

## A round-trip move can change the visible ordinal at the same structural index
- where: src/focus/announcer.ts:138 (bindAnnouncer)
- scenario: A three-column, one-row grid has child order Timeline, Editor, Notes, Logs. Timeline spans two columns and Editor explicitly reserves the middle cell, so the visible order is Editor, Notes, Logs. Move Editor out and back to its original index in one transaction. The move clears the cell reservation, so Timeline can fill the first two columns and Editor takes the last one. Editor changes from position 1 of 3 to 2 of 2, but the announcer returns before comparing the visible orders.
- evidence: read
- severity: low
- size: function
- cause: the move no-op check compares structural slots only
- confidence: sure

## Historical reorder visibility applies the host filter to current placements
- where: src/focus/strategy-visibility.ts:261 (shownChildren)
- scenario: A ContainerHost includes an auxiliary pane only while it has an explicit grid cell, using includeChild. Put that pane immediately before the focused Editor, then reorder it after Editor. The reorder clears its cell. The historical projection has the old cell in previousPlacements, but includeChild sees the current node before that placement is restored on the projected record. Both projections drop the auxiliary pane, so Editor's change from position 2 of 2 to 1 of 1 is silent.
- evidence: read
- severity: medium
- size: function
- cause: projected placement is applied after child filtering
- confidence: sure

## A previously noted headless strategy can override an attached host's missing strategy
- where: src/focus/strategy-visibility.ts:101 (knownStrategy)
- scenario: Render a container headlessly, then attach a ContainerHost whose registry omits that container's strategy id. Leave the strategy id installed and close a focused child. The host provides no layout for the container, yet focus projection calls the earlier headless strategy and can choose another child that the host cannot render.
- evidence: read
- severity: low
- size: line
- cause: a registry miss falls back to stale headless knowledge
- confidence: sure

## Dropping into a collapsed empty dock can silence the move announcement
- where: src/focus/announcer.ts:137 (bindAnnouncer)
- scenario: An empty dock is a child of a measured strip with collapse({ to: 24 }). Its last published geometry is a collapsed rail. Move the focused Editor into that dock. Its first visible child opens it in the live layout, but the deferred announcement can run before the geometry binding publishes the expanded rectangle. shownBranch rejects the old collapsed rectangle and suppresses the entire destination announcement.
- evidence: read
- severity: medium
- size: function
- cause: move validation treats stale destination-ancestor geometry as current
- confidence: sure

## Files read
src/focus/announcer.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 9 -->
