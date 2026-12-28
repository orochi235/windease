## Reorder announcements reconstruct earlier placement with later edits
- where: src/focus/announcer.ts:137 (bindAnnouncer)
- scenario: In a measured horizontal strip ordered Rail, Editor, Logs, give Rail a 0px width and Logs an 80px width, and focus Editor. In one transaction, patch Rail's share, patch its width to 80px, set Logs' width to 0px, and reorder Editor to the front. Bind the announcer without a geometry source so its counts come from the strip projection. Editor is position 1 of 2 in both layouts, but the first Rail placement event is handled after both Rail patches committed and reverses only the share, leaving the final 80px width in the old layout. The announcer speaks a change against that fabricated position.
- evidence: read
- severity: medium
- fix: src/store/events.ts, src/store/patches.ts
- size: function
- cause: partial event delta applied to final placement
- confidence: sure

## Removing one of two container hosts leaves the parent drawn at the old collapse extent
- where: src/focus/strategy-visibility.ts:108 (registerFocusStrategies)
- scenario: Lay out a dock in a strip with a collapse policy for empty docks. Attach two ContainerHosts for the dock, one admitting its visible child and one filtering it out. Lay out the parent strip while both hosts exist, then destroy the admitting host. The filtered host remains, so a fresh collapse query treats the dock as empty. The parent host's cached layout still shows the open dock until another input invalidates it because detaching only notifies watchers of the dock.
- evidence: read
- severity: medium
- size: function
- cause: detach skips collapse invalidation when other hosts remain
- confidence: sure

## An attached host with no matching strategy keeps its parent dock from collapsing
- where: src/focus/strategy-visibility.ts:127 (reachesLayout)
- scenario: Give a dock one visible child and attach its only ContainerHost with a registry that omits the dock's strategy ID. This can also happen when setStrategy changes the dock to an ID absent from its host's registry. The host returns an empty layout and focus projection classifies its children as unplaced. The empty-dock collapse policy is skipped because reachesLayout counts the child as reaching layout even though no host can lay it out.
- evidence: read
- severity: low
- size: function
- cause: host reachability checks the filter without checking strategy availability
- confidence: sure

## An expanded destination peer is omitted from the move announcement
- where: src/focus/revealed.ts:103 (undrawnGeometry)
- scenario: Move a focused Editor into a measured strip after expanding its first peer from 0px to 80px in the same transaction. The geometry source still reports the previous zero-width box and leaves isCurrent undefined. The current layout projection includes both panes, but undrawnGeometry treats the peer's box as current because the peer neither moved nor changed lifecycle and its parent did not change strategy, config, or state. Editor is announced as position 1 of 1 instead of 2 of 2.
- evidence: read
- severity: medium
- size: function
- cause: placement-only changes are omitted from geometry invalidation
- confidence: sure

## A round trip announces an unchanged visible position when it crosses a hidden sibling
- where: src/focus/announcer.ts:191 (bindAnnouncer)
- scenario: Start with a strip ordered Editor, Hidden, Logs with Hidden already hidden and Editor focused. Within one transaction, move Editor to another strip and back at index 1 to get Hidden, Editor, Logs. The final visible order stays Editor, Logs, but the deferred announcement says Editor moved to the original strip, position 1 of 2. Returning to the same parent should use the original visible order to detect a no-op even when the structural index changed.
- evidence: read
- severity: low
- size: line
- cause: visible-order comparison gated on structural index
- confidence: sure

## Navigation discards the store registry's custom visibility answer
- where: src/focus/strategy-visibility.ts:340 (hasCurrentFocusLayout)
- scenario: Register a custom tab strategy in Store's strategies map and let a headless host supply geometry directly. Have the strategy's shownChildren hook return only the active tab, and keep the two tabs' last positive rectangles in the geometry source when selection changes. Navigation accepts the old tab when using the store's registry, because hasCurrentFocusLayout treats the strategy's explicit answer as unsupported and treeShowing falls back to the old rectangle. Passing the same registry as ResolveInput.strategies makes navigation exclude the old tab.
- evidence: read
- severity: medium
- size: function
- cause: authority check omits the store strategy registry
- confidence: sure

## Changing a headless dock's child filter leaves its parent host's collapse layout cached
- where: src/focus/strategy-visibility.ts:175 (noteHeadlessStrategy)
- scenario: Draw an open dock with a visible child in a parent strip's ContainerHost. Draw the dock separately with runStrategyForContainer and then draw it again with an includeChild filter that excludes its only child. The headless renderer now draws an empty dock and a fresh collapse query sees it as empty, but the parent host still returns its cached open extent since the headless input update never tells the parent host to recheck collapse.
- evidence: read
- severity: medium
- size: function
- cause: recording headless filters omits parent layout invalidation
- confidence: sure

## Files read

src/focus/announced-order.ts
src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 7 findings, files read: 12 -->
