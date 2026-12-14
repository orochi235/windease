## Tear-out tabs have no accessible relationship to their displayed content
- where: src/react/stories/TearOut.stories.tsx:116 (Tab)
- scenario: Navigate to Layers and select Channels with ArrowRight using a screen reader. The selected tab changes, but the Channels body is a generic div with no tabpanel role or accessible link to the selected tab. The tab and its displayed panel should be exposed as a pair.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing tabpanel semantics and association
- confidence: sure

## Bounce retains an unbounded transition history
- where: src/react/stories/Throttling.stories.tsx:145 (BounceDemo)
- scenario: Repeatedly click Bounce without using Clear log. Each replay permanently adds four rows to the live table, and each publication scans the entire accumulated history. The story should bound the retained log while preserving the transitions for the bounce being demonstrated.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded log accumulation
- confidence: sure

## Changing flood controls leaves the old store running its reveal schedule
- where: src/react/stories/Throttling.stories.tsx:416 (ColdStartFlood)
- scenario: Set the stagger batch to 1 and the interval to 400ms, click Register 24 panels, then change a control during the reveal. The keyed subtree switches to a fresh store immediately, but the old publisher retains the abandoned store and keeps scheduling its remaining waves for up to about nine seconds. Replacing the store should drain or cancel its pending schedule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending publisher work outlives the store's story subtree
- confidence: sure

## Workspace toggles announce the opposite of their action labels
- where: src/react/stories/Workspace.stories.tsx:116 (Toggle)
- scenario: With the sidebar visible, a screen reader encounters a pressed button named Hide sidebar. After pressing it the sidebar is hidden and the button becomes an unpressed button named Show sidebar. The pressed state and changing label describe opposite states. The button should expose a consistent toggle name or announce its current action without a pressed state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: action label combined with state-based pressed semantics
- confidence: sure

## Worktree removal buttons have indistinguishable accessible names
- where: src/react/stories/Workspace.stories.tsx:299 (WorktreeColumn)
- scenario: Add two worktrees and use a screen reader's buttons list. Both removal buttons are named Remove, so the list provides no way to tell which worktree each button will remove. Each removal control should identify its worktree, especially when Keep its panels is unchecked.
- evidence: read
- severity: low
- fix:
- size: line
- cause: target name appears only in adjacent text
- confidence: sure

## A longer noun in an “of” phrase overrides the card's primary noun
- where: src/react/stories/board-art.ts:720 (motifFor)
- scenario: The board's name generator can produce Egg Cup of Revenants. The lookup finds Revenant before Egg Cup because it sorts by length, so the card wears the revenant instead of the egg cup. Match the primary noun first and retain longest-match precedence for overlapping names at the same position.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global longest match ignores noun position
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
<!-- done: 6 findings, files read: 4 -->
