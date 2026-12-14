## Tear-out tabs have no accessible relationship to their panels
- where: src/react/stories/TearOut.stories.tsx:116 (Tab), src/react/stories/TearOut.stories.tsx:247 (TearOut)
- scenario: Navigate the tablist with a screen reader and select Channels. The button exposes its selection state, but it has no aria-controls target and the displayed Channels body is an anonymous div. The active content should be exposed as the tab's named tabpanel and linked to its tab.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: tab ARIA markup stops at the button
- confidence: sure

## Adding worktrees makes their Remove controls overlap adjacent columns
- where: src/react/stories/Workspace.stories.tsx:372 (WorktreeRow)
- scenario: Repeatedly click Add worktree. The 800px row keeps shrinking each column while the worktree title and Remove button keep their minimum content widths. With enough open worktrees those controls spill into adjacent headers, which cover them, instead of each worktree keeping a usable header and panel.
- evidence: read
- severity: low
- fix: src/react/stories/workspace.css
- size: line
- cause: unlimited columns in a fixed-width row with zero minimum column width
- confidence: sure

## Throttling stories leave publisher timers active after the store is abandoned
- where: src/react/stories/Throttling.stories.tsx:410 (ColdStartFlood), src/react/stories/Throttling.stories.tsx:284 (Bounce), src/react/stories/Throttling.stories.tsx:581 (TruthVsPublished)
- scenario: In ColdStartFlood set batch to 1 and stagger to 400ms, register 24 panels, then change a control or navigate away. The keyed provider discards the old store while its publisher still retains it and schedules a timer for each remaining wave, for up to about nine seconds. Bounce and TruthVsPublished clean up their own gesture timer or churn interval, but likewise leave any pending publisher work alive. Pending work for a discarded story store should be stopped on teardown.
- evidence: read
- severity: low
- fix: src/react/stories/Throttling.stories.tsx
- size: function
- cause: component cleanup omits the owned store's publisher
- confidence: sure

## Bounce retains and reprocesses its entire transition history
- where: src/react/stories/Throttling.stories.tsx:144 (BounceDemo)
- scenario: Keep replaying Bounce without clicking Clear log. Each replay permanently adds four rows for the life of the mounted story, and each subsequent transition and publish copies or scans the accumulated log and renders its table rows. The demo needs a bounded recent history so its memory and per-bounce work stay bounded.
- evidence: read
- severity: low
- fix: src/react/stories/Throttling.stories.tsx
- size: function
- cause: unbounded transition log
- confidence: sure

## A longer noun in the flavor phrase can replace the artwork for the named object
- where: src/react/stories/board-art.ts:722 (motifFor)
- scenario: The card generator's household-object name form can produce Egg Cup of Revenants. The matcher finds Revenant before Egg Cup because the former is longer, and draws a revenant instead of the egg cup named by the generator's household-object slot. Longest-match should disambiguate overlapping names within the subject, such as Artifact Sentinel and Sentinel.
- evidence: read
- severity: low
- fix: src/react/stories/board-art.ts
- size: function
- cause: title-wide length priority ignores the generated name structure
- confidence: sure

## The Spirit Level and Rolling Pin motifs float above the ground
- where: src/react/stories/board-art.ts:131 (MOTIFS.level), src/react/stories/board-art.ts:176 (MOTIFS.pin)
- scenario: Reveal a card named for a Spirit Level or Rolling Pin. Their silhouettes end at y=62 and y=68 respectively, wholly above the art renderer's ground path near y=75. Both objects appear suspended in the sky despite the motif coordinates promising a ground baseline at y=100.
- evidence: read
- severity: low
- fix: src/react/stories/board-art.ts
- size: line
- cause: path coordinates leave a gap beneath the silhouette
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 6 findings, files read: 4 -->
