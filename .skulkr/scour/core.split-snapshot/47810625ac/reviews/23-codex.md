## Wrapping a turned pane can enlarge the slot it is meant to inherit
- where: src/split-fit.ts:33 (replacementSizingHints)
- scenario: In a horizontal strip with room to spare, give a pane preferredSize 120×60, minSize 20×100 and turn 90°. Its rotated preferred width is 60px and the strip applies a 20px width floor. Split it vertically. The wrapper gets the same 60px preferred width but a rotated 100px width floor, so it takes 100px and pushes into the neighboring pane's space. The replacement should preserve the original slot's sizing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rotating a minimum the strip already interprets in layout axes
- confidence: sure

## Wrapping loses the measured footprint of a pane that sizes by content on one axis
- where: src/split-fit.ts:22 (replacementSizingHints)
- scenario: Place a 90°-turned pane with hints.sizing.w set to 'content' and no preferredSize in a horizontal toolbar strip with fill disabled. A measured natural size of 120×60 gives it a 60px width. Split it vertically with that measurement in strict.naturalSizes. The wrapper synthesizes a preferred size of 120×0 before rotating, giving it a 0px preferred width. On its first layout, before the wrapper has a measurement of its own, it renders at 0px with the default toolbar size. It should inherit the measured 60px footprint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: discarding the unrequested dimension of a measured turned box
- confidence: sure

## Strict wrapping queries collapse against the pane's old parent
- where: src/split.ts:607 (assertSplitFits)
- scenario: An app's collapsePolicy returns 24px for an empty tool container only when its parent is the new split group. In a 200px slot, split that empty tool container horizontally with groupId set to that group and a 60px strict width floor. Admission calls the policy with the original parent, so both panes pass. The committed inner strip calls it with the new group and draws the tool container at 24px. The projected parent should be the wrapper, or the column group for a two-axis split.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: current membership used in prospective collapse query
- confidence: sure

## Strict wrapping checks the floated size that the move will replace
- where: src/split.ts:607 (assertSplitFits)
- scenario: Under an attached floating host, float a pane whose preferred width is 40px and give it a floated width of 180px with floatNode. Horizontally split the pane's 180px slot with overflowMode 'unplaced' and a 30px strict width floor. The 180px floated preference makes admission refuse, while the restored 40px preference plus the new 30px floor fits. Admission should use the preference the pane will have inside the wrapper.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: admission runs on pre-dock hints
- confidence: sure

## A collapsed zoom target blocks a strict split even while the strip is unzoomed
- where: src/split.ts:642 (assertSplitFits)
- scenario: Zoom a visible tool container in a horizontal strip, then remove its last child while a collapse policy keeps it visible at 24px. Strip layout ignores zoom on the collapsed container and still renders its siblings. Split one of those siblings horizontally with enough room for its strict floors. Admission sees the zoom ID among visible children and throws NoSpaceError with a one-pane capacity. It should use the same open-child test as strip layout.
- evidence: read
- severity: medium
- fix: src/layout/zoom.ts
- size: function
- cause: zoom check ignores collapse projection
- confidence: sure

## A rejected strict wrap leaves its provisional tab selected
- where: src/split.ts:820 (applyWrap)
- scenario: A stack uses show 'dropped' with no fallback and has its second tab explicitly active. Split that tab with strict sizing. A node.registered listener raises the original tab's minimum when the wrapper registers, so the second fit check rejects. Registration already set the stack's activeId to the wrapper. Cleanup unregisters the wrapper and leaves the stale ID, so the stack shows its first tab instead of the previously selected second tab. A failed wrap should preserve the selection.
- evidence: read
- severity: medium
- fix: src/store/lifecycle.ts
- size: function
- cause: activating a provisional wrapper before validation completes
- confidence: sure

## Splitting the implicit active tab can select a different tab
- where: src/split.ts:889 (selectedSlot)
- scenario: A stack has visible tabs A and B, no activeId and fallback 'next'. Split A, which the stack displays by default. The wrapper is registered at the end, then A departs without transferring the implicit selection. The departure selects B and restoring the wrapper to A's slot leaves B selected. The replacement should stay visible in the slot A held.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot selection checks only the configured active ID
- confidence: sure

## Unsplit restores a floating flag without restoring the floating position
- where: src/split.ts:1008 (unsplitNode)
- scenario: Float a pane at a custom position, split it under an attached floatingStrategy host, remove the other split pane, then unsplit the wrapper. Split moves the saved position to the wrapper's ID and clears the original pane's entry. Unsplit hands back the floating placement bag but does not rekey the position, so the original pane jumps to the default anchor. The surviving pane should take over the wrapper's floating slot.
- evidence: read
- severity: medium
- fix: src/tear.ts
- size: function
- cause: sole-survivor handoff omits keyed strategy state
- confidence: sure

## Strict two-axis root splits reject retained panes intentionally collapsed to zero
- where: src/split.ts:512 (columnsPlacementShortfall)
- scenario: A visible empty tool container in a root strip has a 100px width floor and a collapse policy that holds it at 0px. Reconfigure the root with direction 'both', into [2, 2] and a 300×200 slot. The two new columns fit, but the outer check refuses because the collapsed retained pane renders at 0px. The ordinary strict strip path exempts this intentional collapse and the column path should apply the same rule.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outer column check bypasses collapsed-floor handling
- confidence: sure

## Strict wrapping ignores configuration applied to the new group during registration
- where: src/split.ts:830 (applyWrap)
- scenario: An app configures all split groups with maxItems 1 in a node.registered listener by calling updateContainerConfig. A strict two-pane wrap checks the original input config again after that listener runs, then succeeds while the actual wrapper withholds one pane. The post-registration check should validate the wrapper's live layout options.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: late fit recheck reuses requested config
- confidence: sure

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
src/store-structure.ts

<!-- done: 10 findings, files read: 4 -->
