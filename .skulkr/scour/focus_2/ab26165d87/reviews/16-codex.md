## Headless measurements retain every parent ID a surviving pane visits
- where: src/focus/strategy-visibility.ts:389 (noteHeadlessStrategy)
- scenario: A content-sized pane moves among dynamically created headless groups. Draw it with its natural size in each group, then unregister each vacated group while keeping the pane open. Each draw adds a parent ID and WeakRef to the pane's live lifecycle entry. Collecting the old layouts can clear the referents, but the map holds all the IDs and WeakRefs until the pane itself goes away. Closing the pane also iterates the entire retained history.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: design
- cause: weak values in a map with strong parent ID keys and no parent teardown
- confidence: sure

## A newer unmeasured attachment can override the view used for arrow navigation
- where: src/focus/strategy-visibility.ts:91 (navigationHost)
- scenario: Attach two hosts for the same container with one shared registry. Measure the first and leave the second unmeasured. Call resolveNavigation with that registry and geometry from the measured view, without a sourceHost identity. A custom navigate hook that uses the container width to choose its destination receives no container from the second host and can return null, blocking an arrow move available in the measured view. The registry match should prefer the measured attachment when no specific host was requested.
- evidence: read
- severity: medium
- size: function
- cause: registry matches use attachment order alone
- confidence: sure

## Old reorder projections can use a new installation that reused the same strategy ID
- where: src/focus/revealed.ts:26 (previousArrangement)
- scenario: Bind announcements to an externally drawn custom layout that supplies geometry but has no headless layout note. In one transaction, replace the container strategy and then reinstall its original ID. Have a commit listener draw the new installation with runStrategyForContainer before the transaction-end reorder announcement. The saved previous strategy has no retired layout, and previousArrangement copies the new installation token. The lookup therefore accepts the new headless note for the old arrangement. A new strategy that withholds a formerly visible peer can remove that peer from both sides of the comparison and suppress a focused pane's position-change announcement.
- evidence: read
- severity: low
- fix: src/focus/announcer.ts, src/focus/strategy-visibility.ts
- size: function
- cause: reconstructed container keeps the current installation token
- confidence: likely

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 3 findings, files read: 4 -->
