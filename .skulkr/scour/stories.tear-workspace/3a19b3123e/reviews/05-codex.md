## Docked tabs do not expose their panels to assistive technology
- where: src/react/stories/TearOut.stories.tsx:116 (Tab)
- scenario: Select Channels with ArrowRight while using a screen reader. The tab announces its selection, but the newly shown Channels body at line 247 is a generic div with no tabpanel role or programmatic relationship to the controlling tab. The tab and its content should be exposed as a linked pair.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: function
- cause: tab markup omits the tab-to-panel relationship
- confidence: sure

## Adding worktrees makes neighboring Remove controls overlap
- where: src/react/stories/Workspace.stories.tsx:372 (WorktreeRow)
- scenario: Add twelve worktrees. All thirteen columns are put in one 800px flex row with 8px gaps and no minimum column width. Each column gets roughly 54px, less than the worktree label and Remove button require together. The headers overflow into neighboring columns, where they obscure earlier controls. Added worktrees should retain usable headers and drop areas.
- evidence: read
- severity: low
- fix: src/react/stories/workspace.css
- size: line
- cause: unbounded column count in a fixed-width row with no width floor
- confidence: sure

## Reset can leave published panels in the next cold-start run
- where: src/react/stories/Throttling.stories.tsx:371 (FloodDemo reset)
- scenario: Set notifyMs to 200, register the panels, and wait for all 24 to appear. Click Reset and then Register 24 panels again within the notify window. Reset unregisters in truth and leaves publication queued. Register recreates the same IDs, so the publisher reads the recreated nodes when it drains the dirty entries. The readout can stay at 24/24 across a replay instead of starting at zero and showing the reveal waves.
- evidence: read
- severity: medium
- fix: src/react/stories/Throttling.stories.tsx
- size: line
- cause: reset leaves staggered removals pending when IDs are reused
- confidence: sure


## Bounce retains every transition row for the lifetime of the story
- where: src/react/stories/Throttling.stories.tsx:144 (BounceDemo)
- scenario: Keep clicking Bounce to compare repeated runs without clearing the log. Each replay appends four rows, and the story retains and renders all of them, even though only the active burst can still change. Memory, table size, and the work per publish keep growing throughout the session.
- evidence: read
- severity: low
- fix: src/react/stories/Throttling.stories.tsx
- size: function
- cause: transition history grows without a bound
- confidence: sure

## A longer noun in the card name's modifier overrides the named object
- where: src/react/stories/board-art.ts:722 (motifFor)
- scenario: The `HOUSEHOLD of plural fantasy noun` branch of `nameOf` or `spellName` in `src/react/stories/board-cards/generators.ts` can produce `Egg Cup of Revenants`. The global longest-match scan finds `Revenant` first and selects the revenant silhouette. The object's name is Egg Cup and should select the eggcup silhouette. Longest matching is useful within one noun phrase, such as Artifact Sentinel, but the scan also applies it across the main noun and its modifier.
- evidence: read
- severity: low
- fix: src/react/stories/board-art.ts
- size: function
- cause: longest substring wins across separate noun phrases
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 5 findings, files read: 4 -->
