## Wrapping a turned pane changes its cross-axis slot size
- where: src/split-fit.ts:35 (replacementSizingHints)
- scenario: Put a pane with preferredSize 120×60, aspect 2 and turn 90 in a horizontal strip with crossAlign set to center and room for its full footprint. Split it vertically. Before the split the pane reserves a 60×120 footprint. After the split the wrapper asks for 60 pixels on the main axis but retains aspect 2 and has no turn, so the same parent gives it only 30 pixels on the cross axis. Both inner panes should occupy the original outer slot.
- evidence: read
- severity: medium
- size: function
- cause: rotated footprint combined with the original aspect
- confidence: sure

## Strict wrap evaluates a parent-dependent collapse policy against the old parent
- where: src/split.ts:608 (assertSplitFits)
- scenario: A host collapse policy returns extent 24 for empty containers directly inside its tool strip and leaves empty containers open everywhere else. Split an empty tool container vertically into a new wrapper with a 60-pixel minimum and ample room. The strict check passes the old tool-strip ID to the policy and refuses the split over the 24-pixel extent. The new wrapper is the pane's prospective parent and its layout would leave the pane open.
- evidence: read
- severity: medium
- size: function
- cause: wrap projection leaves the pane in its current parent
- confidence: sure

## Strict wrapping checks a floating pane at the temporary float size
- where: src/split.ts:608 (assertSplitFits)
- scenario: Float a pane with a 400-pixel preferred width using a temporary 100-pixel width, then split it horizontally with overflowMode set to scroll, a 300-pixel slot and 50-pixel floors. Preflight sees the 100-pixel preference and admits the two panes. The wrap's dock metadata restores the original 400-pixel preference when the pane moves, so the inner strip overflows at 450 pixels. Strict admission should use the same restored hint as the completed move.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: fit projection omits dock hint restoration
- confidence: sure

## Unsplit loses the saved coordinates of a floating wrapper
- where: src/split.ts:1036 (unsplitNode)
- scenario: In an attached floatingStrategy container, split a pane floating at a manually chosen position, then remove the new pane and unsplit the wrapper. Split moved the parent's saved position from the pane ID to the wrapper ID. Unsplit copies the floating placement flag but leaves the saved position keyed by the removed wrapper, so the survivor returns at the default position. The survivor should inherit the wrapper's current position.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: replacement transfers placement without strategy state
- confidence: sure

## Unsplit skips the destination strategy's land hook for a sole survivor
- where: src/split.ts:1025 (unsplitNode)
- scenario: Mount a destination strategy whose land hook initializes per-child state for newly arrived IDs. Dissolve a group containing two children and both are reported to land. Dissolve the same group after removing one child and the promoted child is omitted from the settled arrivals because a promote callback is present, even if the destination has no active or zoom selection. The destination should receive the surviving arrival in either case.
- evidence: read
- severity: medium
- fix: src/store/move/move-nodes.ts
- size: function
- cause: promotion conflates selection preservation with arrival reporting
- confidence: sure

## A refused strict wrap leaves its discarded group selected in the parent stack
- where: src/split.ts:820 (applyWrap)
- scenario: In an established stack with tabs A and B, activeId B, show set to dropped and no fallback, start a strict split of B. A node.registered listener increases B's minimum after the provisional wrapper is registered. The second fit check refuses the split and removes the wrapper. Registration has already set the stack's activeId to that wrapper, and cleanup leaves it pointing at the removed ID, so the layout displays A. The refused split should leave B selected.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: provisional registration triggers stack arrival before admission
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts

<!-- done: 6 findings, files read: 4 -->
