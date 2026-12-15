## Move announcements can omit the position of a newly visible pane
- where: src/focus/announcer.ts:109 (bindAnnouncer)
- scenario: Move the focused Editor into a stack configured with `show: 'dropped'` while its old preview or source view has withdrawn Editor's rect. If the destination layout has committed the active ID but its geometry registry still marks Editor unplaced, the projection correctly contains Editor alone. The announcement omits “position 1 of 1” because the old placement verdict overrides that projection. React can retain the old registry through this microtask when store publication is throttled.
- evidence: read
- severity: medium
- size: function
- cause: destination projection is filtered by geometry from before arrival
- confidence: sure

## Move announcements assign visible positions inside withheld branches
- where: src/focus/announcer.ts:104 (bindAnnouncer)
- scenario: Bind a headless announcer without geometry. Move the focused Editor into a visible group inside an inactive stack tab. The store preserves focus on move, and the immediate group's strategy shows Editor. The announcer gives Editor a visible ordinal even though the stack withholds the entire group. The equivalent reorder checks ancestor visibility.
- evidence: read
- severity: medium
- size: line
- cause: move path projects the immediate destination only
- confidence: sure

## A throwing geometry callback escapes deferred announcements and drops later moves
- where: src/focus/announcer.ts:110 (bindAnnouncer)
- scenario: A typed canvas geometry callback queries a surface that was disposed after two focused-subtree moves were queued in the same task. If the callback throws on the first move, the exception escapes the microtask and the second announcement is lost. The callback guard around `say` starts after the geometry reads, while synchronous reorder callbacks have the store emitter's guard.
- evidence: read
- severity: low
- size: function
- cause: deferred listener guard excludes position calculation
- confidence: sure

## Navigation can enter a rail that is still collapsed in the published layout
- where: src/focus/navigable.ts:48 (isOpenPane)
- scenario: A canvas host supplies only `rectOf`. Its strip draws an empty focusable group as a 20 px collapsed rail. Show the group's first child while that visibility update is held by a publication throttle. The published collapse query still says the group is collapsed and the host still draws the rail, but `shownChildren` reads the new live child, sees an open group, and admits the stale rail as a navigation destination.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts
- size: design
- cause: one eligibility check mixes published collapse with live strategy items
- confidence: sure

## Succession can focus a pane excluded by its attached host
- where: src/focus/strategy-visibility.ts:133 (shownChildren)
- scenario: Attach a strip ContainerHost to a strip with Editor, an activity-filtered pane, and Preview. Use the supported `includeChild` option to exclude the middle pane, as in the ContainerHost tests. Close Editor. The host lays out Preview alone, while the focus projection passes both remaining records to the strip and succession picks the filtered middle pane.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: function
- cause: attached focus projection omits the host's child filter
- confidence: sure

## Headless succession treats explicitly unplaced grid cells as shown
- where: src/focus/strategy-visibility.ts:92 (fallbackStrategies)
- scenario: A canvas host uses the public `runStrategyForContainer` with the built-in grid, without attaching a ContainerHost. In a two-column grid, give Editor cell (0,0), an adjacent focusable pane cell (2,0), and Preview cell (1,0). Closing Editor leaves the adjacent pane unplaced and Preview on screen. The grid's visibility hook can answer this without a viewport, but the focus fallback never consults it and picks the off-grid pane.
- evidence: read
- severity: medium
- size: line
- cause: the built-in visibility registry omits grid
- confidence: sure

## Directional strategy overrides receive panes the layout host filtered out
- where: src/focus/resolve.ts:112 (builtinResolve)
- scenario: A headless ContainerHost renders Editor and Preview and filters an activity-disabled pane out of the order between them. Its custom strategy's navigation hook returns `null` when the next layout item is a divider, and the filtered pane is that divider. Right from Editor stops because the hook gets the store's unfiltered items. On the host's actual item list, the same hook selects Preview.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/container-host/wire.ts
- size: function
- cause: directional navigation ignores the attached host's child filter
- confidence: sure

## Succession can miss the pane that becomes visible when its split dissolves
- where: src/focus/successor.ts:119 (chooseSuccessor)
- scenario: A non-focusable autoUnsplit strip group has a 100 px outer slot, a focused Editor, and a second focusable pane saved at 0 px within the group. Another pane elsewhere is focusable. Close Editor. Succession filters the sibling using its old 0 px placement and focuses the other pane. The ensuing unsplit clears the survivor's inner placement and gives it the group's visible 100 px outer slot, where focus should have stayed.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/store/focus/succession.ts
- size: design
- cause: departure projection models removal but omits the survivor promotion
- confidence: sure

## Succession can focus a pane with no rendered cross-axis area
- where: src/focus/successor.ts:54 (isShownSuccessor)
- scenario: In a horizontal strip with a measured height of 40 and vertical padding of 20, the placements have zero height even though their widths are positive. If the focused pane is hidden while its parent is squeezed to that height, the strip's projected visibility admits its sibling based on width alone. Succession takes the invisible sibling instead of continuing to a visible pane in another root. Navigation rejects the same sibling because its rect is too short.
- evidence: read
- severity: medium
- fix: src/layout/strip/strategy.ts
- size: function
- cause: projected strip visibility checks only the main-axis extent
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

<!-- done: 9 findings, files read: 9 -->
