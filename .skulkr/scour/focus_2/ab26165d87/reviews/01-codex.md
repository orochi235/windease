## Detaching the last host can leave an occupied layout cached after its container becomes empty
- where: src/focus/strategy-visibility.ts:162 (registerFocusStrategies)
- scenario: With a collapse policy that gives empty groups zero width, draw a group's only visible child through a mounted host. A headless draw of that group with an includeChild filter that excludes the child records the filter while the mounted host still takes precedence, so the enclosing row stays open. Destroy the group's only host. passesFilters now uses the headless filter and reports the group empty, but the enclosing host never receives the nested change and keeps its cached open width. The teardown exception intended to avoid reopening an unmounted pane also suppresses this transition in the other direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional suppression of the last-host occupancy transition
- confidence: sure

## A failed headless draw notifies the enclosing host of a layout that never succeeded
- where: src/focus/strategy-visibility.ts:270 (noteHeadlessStrategy)
- scenario: Outside a store transaction, start with a visible group in a mounted strip whose collapse policy closes empty groups. Subscribe to the strip and draw the group with runStrategyForContainer using a filter that excludes its child and a custom strategy that throws on the empty input. Recording the filter immediately recollapses the strip and synchronously notifies its subscriber before the group's strategy runs. runStrategyForContainer subsequently throws and restores the note, reopening the strip and notifying again. A failed draw should leave the enclosing strip's previous layout in effect without publishing an intermediate layout.
- evidence: read
- severity: medium
- fix: src/run-strategy.ts
- size: function
- cause: occupancy published before the draw succeeds
- confidence: sure

## Headless redraws can leave enclosing layouts using old child size limits
- where: src/focus/strategy-visibility.ts:269 (noteHeadlessStrategy)
- scenario: A mounted strip draws a nested headless strip whose visible children cap its width. Redraw the nested strip with an includeChild filter that leaves only a smaller capped child, with no collapse policy configured. derivedLimits reads the new filter when it recomputes, but the headless note only triggers recheckOccupancy, which immediately returns without a collapse policy. The enclosing host keeps returning the layout computed with the larger cap until some unrelated change invalidates it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: headless layout changes notify occupancy readers only
- confidence: sure

## Old geometry can suppress a move announcement when a sibling vacates the destination's slot
- where: src/focus/revealed.ts:85 (rearrangedIntoView)
- scenario: A strip with maxItems: 1 draws group A and leaves sibling group B unplaced. In one transaction move A out, then move a focused pane from another root into B. The strip now places B, but an undated geometry source still reports B unplaced. The wrapper tracks arrivals into B and lacks the previous child order of the strip. With no strategy, config, state, or placement change to the strip, it treats B's measurement as current. shownBranch then suppresses the focused pane's move announcement even though the new layout reaches B.
- evidence: read
- severity: medium
- fix: src/focus/announcer.ts
- size: function
- cause: reveal detection omits children leaving the layout
- confidence: sure

## A replacement headless draw can erase the old layout before the strategy-change event
- where: src/focus/strategy-visibility.ts:269 (noteHeadlessStrategy), src/focus/strategy-visibility.ts:362 (retiredLayout)
- scenario: Draw a container with a custom headless strategy that withholds some siblings, with the implementation supplied directly to runStrategyForContainer. In one unthrottled store transaction, change its strategy, draw the replacement, and reorder the focused child. The new headless note replaces the only record of the old draw before the post-commit strategyChanged listener can retrieve it. The reorder announcement falls back to treating the old siblings as visible because the old custom strategy cannot be resolved, giving the wrong comparison of positions.
- evidence: read
- severity: low
- fix: src/store/container.ts, src/focus/announcer.ts
- size: design
- cause: historical layout looked up after replacement
- confidence: sure

## Files read

src/focus/revealed.ts
src/focus/strategy-visibility.ts
src/focus/successor.ts
src/focus/types.ts

<!-- done: 5 findings, files read: 4 -->
