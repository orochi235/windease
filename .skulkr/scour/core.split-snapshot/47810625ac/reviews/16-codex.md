## Strict grid splits reject spanning panes that fit after grid justification
- where: src/split-fit.ts:135 (gridShortfall)
- scenario: Reconfigure a 200px-wide root with one retained pane spanning two columns and a 100px minimum width. Add one pane using a three-column grid with 40px fixed cells and justify: 'between'. The rendered span is 120px because justification adds 40px between tracks, but the preflight divides 100px by two and rejects the split against the 40px cell width.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: nominal gaps checked before justified geometry
- confidence: sure

## Strict grid splits reject usable space reclaimed from collapsed tracks
- where: src/split.ts:534 (assertSplitFits)
- scenario: Reconfigure a 200px-wide grid root with one retained empty container that the collapse policy holds at 20px. Use three columns and add two panels with 80px minimum widths. Grid geometry gives the retained pane 20px and the new panes 90px each, but the nominal check requires three 80px columns and rejects the split before layout.
- evidence: read
- severity: medium
- fix: src/split-fit.ts
- size: function
- cause: collapse-held tracks treated as uniform
- confidence: sure

## Strict split admission drops the measurements of content-sized panes
- where: src/split.ts:398 (proposedPane)
- scenario: Wrap a pane using hints.sizing.w: 'content' whose measured width is 160px. Split into a 200px-wide strip using overflowMode: 'unplaced' and a strict minimum width of 60px. Preflight models the original at its unmeasured 60px floor and admits both panes. Once measured, the original takes 160px and the new pane is withheld because the 60px it needs would put the row at 220px.
- evidence: read
- severity: medium
- fix: src/split-types.ts, src/store/options.ts
- size: design
- cause: strict input carries slot size without pane measurements
- confidence: sure

## A strict wrap can pass against the old pane width and render below its floor
- where: src/split.ts:609 (assertSplitFits)
- scenario: In a 500px-wide filled horizontal strip, the target uses a 300px preferred width and its flexible sibling gets 200px. Strict-split the target vertically with a 280px width floor. The proposed inner layout passes at the old 300px width. The wrapper inherits placement but has no preferred width, so it and the sibling divide the outer strip into 250px slots. Both inner panes render at 250px.
- evidence: read
- severity: medium
- size: design
- cause: wrapper changes the parent geometry used for admission
- confidence: sure

## Strict strip splits budget a gap for panes collapsed to zero
- where: src/split-fit.ts:72 (rowShortfall)
- scenario: Reconfigure an 80px-wide root as a horizontal strip with an 8px gap. Its only retained child is a visible empty container that the collapse policy holds at 0px, and the new pane needs 80px. Strip layout puts the collapsed pane outside the row and draws the new pane at 80px. The strict preflight counts a gap between them and rejects the split as needing 88px.
- evidence: read
- severity: medium
- fix: src/split.ts
- size: function
- cause: nominal pane count includes zero-extent collapsed panes
- confidence: sure

## Unsplit carries a sole survivor's inner pin into an unpinned outer slot
- where: src/split.ts:923 (unsplitNode)
- scenario: Pin the sole child at index 0 inside an unpinned group, then unsplit the group into a parent that allows pinning. The move carries the child's inner pin and clamps it to its new index. Slot restoration receives the group's null pin and never removes the carried pin, so the survivor unexpectedly holds its index against sibling reorders.
- evidence: read
- severity: medium
- size: function
- cause: inner pin survives placement transfer
- confidence: sure

## Strict strip splits reject a stale fixed size that collapse policy overrides
- where: src/split.ts:602 (assertSplitFits)
- scenario: A visible empty container has a 60px width floor and an old 40px placement width. The collapse policy currently holds it at 80px. Reconfigure its root as a horizontal strip with a 200px viewport and add a pane that needs 60px. Strip would render the retained pane at 80px and leave 120px for the new pane. Strict preflight rejects the retained pane against its inactive 40px placement width.
- evidence: read
- severity: medium
- size: function
- cause: fixed-size guard bypasses collapse precedence
- confidence: sure

<!-- src/snapshot.ts is absent from the worktree and frozen commit. -->

## Files read
src/split-fit.ts
src/split-types.ts
src/split.ts
<!-- done: 7 findings, files read: 3 -->
