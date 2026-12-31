## Moving a measured pane through temporary headless containers grows its measurement index indefinitely
- where: src/focus/strategy-visibility.ts:304 (noteHeadlessStrategy)
- scenario: Keep one content-sized pane open, move it through successively created containers with distinct IDs, and draw it with runStrategyForContainer and a natural-size map in each destination. Unregister each old container after moving the pane out. The pane's lifecycle keeps its byParent map alive, and publish adds one key per destination. Collecting an old measurement map clears the WeakRef target but leaves the parent ID and WeakRef in the index. Both memory use and the work of eventually unregistering the pane grow with the number of destinations it has ever visited.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dead measurement references retain their index keys
- confidence: sure

## A newly attached host erases the outgoing layout from reorder comparisons
- where: src/focus/strategy-visibility.ts:758 (focusLayoutInputs)
- scenario: Draw a two-tab container headlessly under an app-specific stack ID, with the focused editor as the active tab and second in child order. In one transaction switch to a strip with maxItems 1, attach a measured host whose registry contains only strip, and reorder the editor to the first slot. The editor stays first among the panes users can enter. The announcer captures the outgoing headless layout, but focusLayoutInputs ignores it whenever a host is attached. The new host cannot resolve the old stack ID, so the comparison sees no previously reachable editor and can announce “position 1 of 1” despite the unchanged ordinal.
- evidence: read
- severity: medium
- fix: src/showing.ts
- size: function
- cause: current host masks the retired renderer during historical projection
- confidence: sure

## Hiding and showing a pane in one transaction invalidates geometry that never stopped describing it
- where: src/focus/revealed.ts:154 (undrawnGeometry)
- scenario: Bind the announcer with an undated GeometrySource that reports a destination dock as too small to enter. Its parent's measured strip still predicts an open slot because the size restriction comes from the host's presentation. In one transaction hide and show the dock, then move the focused editor into it. The dock was visible in both the drawn and final trees, and no intermediate hidden layout was drawn. The recorded show nevertheless marks its measurement stale, so the announcement describes a move into a dock the source still says cannot be entered.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a visible transition is used without checking the drawn lifecycle
- confidence: likely

## An unmeasured duplicate host can take over directional navigation
- where: src/focus/strategy-visibility.ts:91 (navigationHost)
- scenario: Mount a measured ContainerHost and then a second, unmeasured ContainerHost for the same container using the same registry. Give the second host a filter that omits the current pane, as when preparing a secondary view of selected panes. Call resolveNavigation with the shared registry, geometry from the measured host, and no sourceHost. The registry match selects the unmeasured host, so its filter removes the current pane and the strategy's navigate hook is skipped. Geometry can then move focus even when the drawing host's navigate hook would refuse with null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: registry matches use attachment order without considering viewport availability
- confidence: sure

## Files read
src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 4 -->
