## Same-axis split flattens panes into an implicitly flowed page
- where: src/focus/arrangement.ts:57 (arrangementOf)
- scenario: Use pageStrategy(pageStrategy(stripStrategy)) with both pager configs left at their defaults and split a pane on outer page 0 along the strip's axis. The renderer forces the inner pager to flow. Arrangement traversal reads the inner pager's raw options and leaves flowed false, so resolveMode can flatten the split into the paged row. The new panes can spill onto another inner page instead of staying with the original pane in a split group.
- evidence: read
- severity: medium
- fix: src/layout/page.ts
- size: function
- cause: arrangement traversal bypasses pager option and state forwarding
- confidence: sure

## Focus succession skips a promoted pane that the slot replacement will show
- where: src/focus/strategy-visibility.ts:321 (shownChildren)
- scenario: Attach a custom strategy that stores the selected child ID in state, shows only that child, and implements renameChild to retain the selection when another child takes its slot. Select an autoUnsplit group, focus one of its two panes, and unregister that pane. The focus projection substitutes the surviving pane in the row but leaves the selection pointing at the group. It can choose focus elsewhere or clear it, even though the actual slot replacement renames the selection and shows the surviving pane.
- evidence: read
- severity: medium
- fix: src/store/replace-slot.ts
- size: design
- cause: projected replacement bypasses the strategy's renameChild hook
- confidence: sure

## Bare grid navigation trusts a stale rectangle after the grid withholds its pane
- where: src/focus/strategy-visibility.ts:165 (hasCurrentFocusLayout)
- scenario: Use the built-in grid ID with cols: 1 and two measured panes, then set maxRows: 1 before the geometry adapter refreshes. Grid shownChildren can already determine that the second pane lost its cell from the config and items alone. Navigation treats the result as nonauthoritative without a mounted host or explicit registry and can still cycle to the second pane using its former rectangle.
- evidence: read
- severity: medium
- fix: src/focus/navigable.ts
- size: function
- cause: authority test omits deterministic built-in grid visibility
- confidence: sure

## Headless navigation projects a drag-open pane as closed
- where: src/focus/strategy-visibility.ts:263 (shownChildren)
- scenario: A headless renderer calls runStrategyForContainer with a drag that opens an empty strip rail, and supplies the returned placements through GeometrySource.rectOf. The headless note records the viewport and state but drops the drag. Without an additional GeometrySource.activeDrag callback, navigation reprojects the rail at rest and rejects the real open placement. The equivalent attached ContainerHost works from the same rectangle-only geometry.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts, src/focus/navigable.ts, src/focus/resolve.ts
- size: function
- cause: headless layout inputs omit drag
- confidence: sure

## Files read

src/focus/announcer.ts
src/focus/arrangement.ts
src/focus/minimum-extent.ts
src/focus/name.ts
src/focus/navigable.ts
src/focus/nullAdapter.ts
src/focus/resolve.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 4 findings, files read: 10 -->
