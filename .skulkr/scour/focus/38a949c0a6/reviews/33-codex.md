## Focus succession can select a stack tab with no visible body
- where: src/focus/strategy-visibility.ts:195 (shownChildren)
- scenario: Mount a stack whose header fills its height, with a visible editor focused in another container and another reachable pane available. When the editor closes, the stack's visibility hook supplies its active tab even though the tab body is zero pixels high. The projection accepts that ID without running measured layout, so succession can focus the zero-height tab that keyboard navigation excludes.
- evidence: read
- severity: medium
- fix: src/layout/stack.ts
- size: function
- cause: stack visibility hook ignores measured body extent
- confidence: sure

## Grid visibility can admit zero-size cells as focus successors
- where: src/focus/strategy-visibility.ts:195 (shownChildren)
- scenario: A measured grid in squeeze mode has padding that consumes the viewport. Its visibility hook returns the tiled cell IDs even though the resulting cell rectangles have zero extent. On closing a focused pane, succession can select one of these cells instead of a reachable pane elsewhere. Navigation rejects the same cells at its one-pixel threshold.
- evidence: read
- severity: medium
- fix: src/layout/grid/strategy.ts
- size: function
- cause: grid visibility hook checks cell assignment without cell extent
- confidence: sure

## Closing a pane in a dissolving split can focus the wrong stack tab
- where: src/focus/successor.ts:62 (isShownInAncestors)
- scenario: A stack contains an ordinary tab followed by an explicitly active auto-unsplitting group with two panes. Close the focused pane in the group. The projection swaps the group ID for the survivor in childOrder but keeps activeId pointing to the group, so it rejects the survivor and can focus the first tab. Unsplit then transfers activeId to the surviving pane, leaving focus on the withheld tab.
- evidence: read
- severity: medium
- fix: src/focus/strategy-visibility.ts, src/split.ts
- size: function
- cause: projected promotion drops the active slot selection
- confidence: sure

## Measured rectangles can make a strategy-withheld pane navigable
- where: src/focus/navigable.ts:46 (isOpenPane)
- scenario: A headless host supplies the documented rectOf-only geometry, retaining local rectangles for both tabs of a stack, and changes activeId. A positive rectangle for the inactive tab returns true before the stack visibility query runs. F6 and directional navigation can select the withheld tab despite the stack's authoritative selection.
- evidence: read
- severity: medium
- size: function
- cause: a positive rectangle shortcuts strategy visibility when placement is unknown
- confidence: sure

## Moving focus into a newly expanded destination can undercount its peers
- where: src/focus/announcer.ts:116 (bindAnnouncer)
- scenario: With destination pane A measured, show an existing hidden sibling B and move the focused editor after B in one store transaction. If geometry still reflects the previous render when the move microtask runs, the new projection contains A, B and Editor. The missing-rectangle fallback admits Editor alone and drops B, announcing position 2 of 2 instead of 3 of 3.
- evidence: read
- severity: low
- size: function
- cause: only the moved pane can override geometry that predates the transaction
- confidence: sure

## Focus projection invents placements when the attached registry lacks the strategy
- where: src/focus/strategy-visibility.ts:123 (shownChildren)
- scenario: A mounted container switches from a registered strategy to the built-in strip ID while its explicitly supplied registry still lacks strip. With a viewport present, ContainerHost returns an empty layout. The focus projection silently falls back to its own strip strategy, allowing succession to focus children the host does not place.
- evidence: read
- severity: medium
- size: line
- cause: headless built-in fallback is used even when an attached host owns strategy resolution
- confidence: sure

## An auto-unsplit projection loses the surviving pane's content measurement
- where: src/focus/strategy-visibility.ts:164 (shownChildren)
- scenario: A shelf contains a split group and a separate sized pane. The split's survivor sizes to content and has a natural size in the split host, with no preferred-size hint. Closing the other pane projects the survivor into the shelf, but looks for its measurement only in the shelf host. Shelf omits the apparently unsized survivor, so focus moves elsewhere even though the surviving pane already had a measurement and is the intended successor.
- evidence: read
- severity: medium
- fix: src/focus/successor.ts
- size: function
- cause: projected promotion reads only the destination's measurements
- confidence: sure

## Home and End can navigate within a focused pane's former parent
- where: src/focus/resolve.ts:154 (builtinResolve)
- scenario: With publication throttled, move the focused pane to another parent, then resolve an ordinal navigation intent before its membership publishes. Next and previous reject the stale source through isNavigationFocusable. First and last skip that guard and can return a pane in the old parent, even though the source now belongs to another sibling group.
- evidence: read
- severity: medium
- size: line
- cause: inconsistent source validation across sibling navigation intents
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

<!-- done: 8 findings, files read: 9 -->
