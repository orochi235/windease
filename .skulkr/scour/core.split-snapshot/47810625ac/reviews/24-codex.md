## Strict split evaluates a wrapped pane's collapse policy against its old parent
- where: src/split.ts:603 (assertSplitFits)
- scenario: An empty, visible group occupies a 120px grid cell. A policy keyed to the proposed horizontal wrapper ID would collapse that group to zero there. With an 80px floor per pane, admission consults the old grid parent, treats the empty group as open and throws. Under the new parent the group would take zero width and the new pane would fit. The projection should query the wrapper or first column as appropriate.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: prospective layout queries the incumbent parent
- confidence: sure

## A quarter-turned pane is checked against the wrong dimensions
- where: src/split-fit.ts:76 (placementShortfall)
- scenario: Wrap a pane with preferred and minimum size 120×60 and turn 90° in a strict vertical split. With a 100×300 slot, the strip can draw the pane at 120×60 inside its 60×120 rotated footprint and leave room for the new pane. The strict check compares 120px of minimum width to the footprint's 60px width and throws.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: line
- cause: unrotated floors compared to rotated bounds
- confidence: sure

## A collapsed strip pane with a nonzero extent still has to meet its expanded floor
- where: src/split.ts:434 (stripPlacementShortfall)
- scenario: An empty pane has a 100px width floor and the store uses the documented collapse policy with `to: 24`. Split a neighboring pane in the same strip or wrap the empty pane under a policy that applies in both parents. When the strict simulation includes the 24px pane, it compares that width against 100px and refuses even if all open panes fit. The policy's extent should override the floor on the collapse axis for any valid collapse extent.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: collapse exemption limited to zero
- confidence: sure

## Unsplit loses the floating position of a sole survivor
- where: src/split.ts:1007 (unsplitNode)
- scenario: Float a panel at (250, 140) in a floating strategy, split it into a group, then close the added pane and call unsplit. Split transfers the floating strategy's position entry from the panel ID to the group ID. Unsplit restores the floating placement flag but leaves the position keyed to the deleted group, so the survivor falls back to the default position. The strategy's slot state should be handed back with the placement.
- evidence: read
- severity: medium
- fix: src/split.ts, src/tear.ts
- size: function
- cause: promotion transfers placement but omits strategy state
- confidence: sure

## A provisional split wrapper can overwrite the selected tab before the split is rejected
- where: src/split.ts:821 (applyWrap)
- scenario: Split a background tab in an established stack with `show: 'dropped'` and an explicit active tab. In a synchronous wrapper registration or show listener, raise the target's size floor enough to fail the strict recheck. Registering the wrapper immediately selects it. Cleanup removes it but does not restore the original tab, so fallback can pick a different tab or leave the deleted ID selected. The wrapper should become eligible for selection only after its admission succeeds, as in splitInto.
- evidence: read
- severity: medium
- fix: src/split.ts, src/store/lifecycle.ts
- size: function
- cause: registration activates a provisional wrapper
- confidence: sure

## Split can apply mutations to a wrapper destroyed by its show observer
- where: src/split.ts:830 (applyWrap)
- scenario: In a synchronous lifecycle observer, send destroy to the provisional wrapper when it becomes visible. Split continues past show, applies the strict floor to the original pane and can transfer selection to the destroyed group. The attempted move into that group then throws outside cleanup. The original pane should stay unchanged and the provisional wrapper should be removed, as for the same observer on splitInto.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: wrapper lifecycle is unchecked after show
- confidence: sure

## Split drops a zoom selection made during wrapper registration
- where: src/split.ts:839 (applyWrap)
- scenario: In a horizontal strip zoomed to A, vertically split sibling B. A synchronous node.registered listener selects B by setting zoom when it sees the new wrapper. The early selection capture excludes zoom and the later filter cannot add it. B moves below the strip and zoom refers to a former child, so layout returns to the unzoomed row. The new zoom should transfer to B's wrapper.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: line
- cause: new selections discarded by intersection with stale selection
- confidence: sure

## A wrapper stretches across a strip that had aligned its turned pane
- where: src/split-fit.ts:31 (replacementSizingHints)
- scenario: A horizontal strip with `crossAlign: 'center'` lays out a 120×60 pane turned 90° in a 300px-tall container. Its footprint is centered at 60×120. Vertically split the pane. The replacement has preferred size 60×120 but no turn or aspect, so the parent stretches it to all 300px of cross extent. The wrapper should keep the original footprint's cross alignment and size.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: rotated footprint loses the shape used for cross alignment
- confidence: sure

## Strict split sizes a floating pane before restoring its docked preferred size
- where: src/split.ts:389 (proposedPane)
- scenario: With a floating strategy attached, use floatNode to give a pane a 300px floating width that replaces a 100px preferred width. Split it horizontally with `overflowMode: 'unplaced'`, a 300px slot and an 80px floor. Strict admission budgets 300px for the old pane and withholds the new pane. Committing the split would restore the old pane's preferred width to 100px on docking, so both panes would fit.
- evidence: read
- severity: medium
- fix: src/split.ts, src/tear.ts
- size: function
- cause: admission uses pre-dock sizing hints
- confidence: sure

## Replacing the active tab loses selection when the stack uses a registered alias
- where: src/split.ts:889 (selectedSlot)
- scenario: Attach a host that registers stackStrategy as `tabs`. Select the second tab explicitly and split it. The Store recognizes the alias for stack departure and layout, but selectedSlot rejects the alias and leaves activeId pointing at the old child or lets fallback select a different tab. The replacement should keep the active tab just as it does under the built-in strategy ID. Promoting a sole survivor from an active group in the same aliased stack has the same problem.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: line
- cause: literal strategy ID used for stack selection
- confidence: sure

## Strict grid split rejects a pane whose collapse policy holds its track under its floor
- where: src/split.ts:547 (gridPlacementShortfall)
- scenario: Reconfigure a root into a strict two-column grid with an existing empty container and one new pane. The empty container has a 100px width floor and collapses to a 24px rail. Grid gives the new pane the remaining width and marks the rail collapsed, but admission compares the rail's 24px width with 100px and refuses. The held track should follow the collapse policy while open panes still have to meet their floors.
- evidence: read
- severity: medium
- fix: src/split.ts, src/split-fit.ts
- size: function
- cause: floor check ignores grid's held tracks
- confidence: sure

## Splitting the implicitly active first tab selects its neighbor
- where: src/split.ts:889 (selectedSlot)
- scenario: Make a stack with visible tabs A and B, `fallback: 'next'`, and no explicit activeId. A is displayed by default. Split A. The handoff misses the default selection, so moving A into the wrapper triggers fallback and explicitly selects B. Returning the wrapper to A's index does not make it active. The wrapper should inherit the effective selected slot.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: selection handoff only checks explicit activeId
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts

<!-- done: 12 findings, files read: 4 -->
