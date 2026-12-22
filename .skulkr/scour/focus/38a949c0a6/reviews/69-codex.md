## A reorder can reconstruct the old layout with the new headless strategy
- where: src/focus/strategy-visibility.ts:222 (focusLayoutInputs)
- scenario: Render a headless stack ordered [A, B] with B active and focused. In one transaction switch to a strip with maxItems 1, render that strategy, and reorder B to the first slot. The announcer rebuilds the old stack record but projects it using the new strip note for the same lifecycle. It sees A in the old arrangement and announces B as moving to position 1 of 1, even though B already held that position in the old stack.
- evidence: read
- severity: medium
- fix: src/focus/revealed.ts, src/focus/announcer.ts
- size: design
- cause: headless layout notes lack historical strategy identity
- confidence: sure

## Reorder announcements trust measurements explicitly marked stale for the final arrangement
- where: src/focus/announced-order.ts:67 (reorderedPeers)
- scenario: In a sized strip, a transaction expands a zero-width sibling and reorders the focused pane. The sibling can be open in both structural projections because the old projection restores order and container settings but still reads the sibling's new placement. A geometry source can report the earlier zero-width box and explicitly report isCurrent false. The unconditional belief override then excludes the newly expanded sibling from the announced final position and total even though the current layout admits it.
- evidence: read
- severity: medium
- size: function
- cause: one forced geometry answer for both arrangements
- confidence: sure

## A move out and back ignores the original container settings when deciding whether to speak
- where: src/focus/announcer.ts:177 (bindAnnouncer)
- scenario: Focus Editor in slot 0 of a strip that shows only one item with maxItems 1. In a transaction move it to another strip, change the original strip to maxItems 2, and move Editor back to slot 0. With no geometry source, the old order is evaluated against maxItems 2, so both comparisons report position 1 of 2 and the move announcement is suppressed. The original visible position was 1 of 1. The reorder handler reconstructs earlier settings, but the move handler omits them.
- evidence: read
- severity: medium
- size: function
- cause: original settings omitted from round-trip comparison
- confidence: sure

## Cycle navigation rejects a reopened branch using stale placement before consulting layout
- where: src/focus/navigable.ts:130 (navigableLeaves)
- scenario: A geometry source retains child rectangles during a page transition. It still reports the nested tray as unplaced from the prior page and marks the tray measurement non-current, while the current assigned-page projection shows that tray. A measured child passes canNavigateTo because its ancestor's current layout supersedes the outdated placement answer. Cycle navigation skips the entire tray before reaching that check, so the same child can be targeted by a navigation policy but is missing from the cycle.
- evidence: read
- severity: medium
- size: line
- cause: unconditional geometry veto before current layout check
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

<!-- done: 4 findings, files read: 12 -->
