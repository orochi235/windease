## Strict strip splits reject panes that fit in overlap mode
- where: src/split-fit.ts:70 (rowShortfall)
- scenario: Wrap a pane in a 110px-wide x strip with `overflowMode: 'overlap'`, zero gap, and 60px strict width floors for both panes. The floor sum rejects the split at 120px before layout can place two 60px panes with 10px of overlap inside the 110px slot.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: additive floor precheck ignores overlap layout
- confidence: sure

## Strict grid splits reject open panes that fit beside collapsed rails
- where: src/split.ts:533 (assertSplitFits)
- scenario: Reconfigure a 200px-wide root as a two-column grid containing an existing empty group held at 30px by the collapse policy and a new pane with a 150px width floor. The uniform precheck demands 300px before the grid can lay out a 30px rail and a 170px open column.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: uniform track precheck ignores held tracks
- confidence: sure

## Wrapping a hint-sized pane can create a group too narrow for the accepted strict floor
- where: src/split.ts:738 (applyWrap)
- scenario: In a 500px-wide filled x strip with no gap, give one pane a 400px preferred width and leave its sibling unsized. Strictly split that pane along y with its reported 400px width and a 300px width floor. The inner check passes, but the hintless wrapper and sibling each get 250px in the outer strip. The two resulting panes draw 250px wide.
- evidence: read
- severity: medium
- size: design
- cause: wrapper loses the sizing inputs that produced the checked slot
- confidence: sure

## Strict two-direction splits reject layouts that fit with strip step rounding
- where: src/split-fit.ts:99 (columnsShortfall)
- scenario: Wrap a pane in a 110px-wide 2×2 split with `step: 20`, zero spacing, and an existing 60px width floor on the first pane. The outer strip rounds its first column from 55px to 60px and gives the second column the 50px remainder. Both columns fit their panes, but the nominal check demands two 60px columns.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: widest column floor is copied to every column before placement
- confidence: sure

## Strict strip splits charge gaps beside panes collapsed to zero
- where: src/split-fit.ts:72 (rowShortfall)
- scenario: Split an x-strip root with one visible empty group held at 0px by the collapse policy, an 8px gap, and a 100px-wide slot. Request one new pane with a 100px width floor. The check demands 108px, although strip layout leaves no gap for the closed group and gives the open pane the full 100px.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: nominal gap count includes closed zero-extent panes
- confidence: sure

## Strict reconfiguration rejects the stored width of a pane drawn at its collapse extent
- where: src/split.ts:601 (assertSplitFits)
- scenario: A visible empty group has an 80px collapse rail, a 60px minimum width, and a stored 40px width. Split its root into a filled x strip with 200px of room and a new pane with a 60px floor. Strict admission refuses the group's stored 40px width, although strip layout gives it 80px and the new pane 120px.
- evidence: read
- severity: medium
- size: function
- cause: fixed-extent check ignores the higher-priority collapse extent
- confidence: sure

## Strict admission reads stale collapse state under publication throttling
- where: src/split.ts:398 (proposedPane)
- scenario: Configure a hide dwell and a zero-extent collapse policy. In a filled 100px strip root with `overflowMode: 'scroll'`, let a group occupy an 80px stored width while its only child is visible. Hide that child and immediately split the root with a new pane that needs 60px. The group is empty in truth, but strict admission reads the child's still-visible published state through `childToLayoutItem`, simulates a 140px scroll extent, and rejects a split that fits once the dwell ends.
- evidence: read
- severity: medium
- size: function
- cause: truth-based split preflight uses published collapse projection
- confidence: sure

<!-- src/snapshot.ts is absent from the specified frozen commit. -->

## Files read

src/split-fit.ts
src/split-types.ts
src/split.ts
<!-- done: 7 findings, files read: 3 -->
