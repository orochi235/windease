## Tearing out the focused tab loses keyboard focus
- where: src/react/stories/TearOut.stories.tsx:208 (PanelStackTabs)
- scenario: Focus Layers with Tab, then drag Layers out while its button has focus. The keyed button unmounts when the tab leaves the stack. The fallback selects Channels and changes its tabIndex, but no code transfers focus to it. Keyboard focus falls out of the widget instead of following the remaining active tab, so an immediate ArrowRight no longer reaches the tab strip.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: no focus handoff when a tab leaves
- confidence: sure

## Flood still promises staged publication with throttling switched off
- where: src/react/stories/Throttling.stories.tsx:402 (FloodDemo)
- scenario: Leave the batch at 4, switch throttled off, and click Register 24 panels. The explanation says a small batch makes the published counter climb in visible steps, even though the passthrough store exposes all 24 synchronous registrations in one notification. The explanation should describe the active mode so the observed jump to 24 agrees with it.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: caption ignores the throttle control
- confidence: sure

## The tab strip captures modified browser navigation shortcuts
- where: src/react/stories/TearOut.stories.tsx:210 (PanelStackTabs)
- scenario: With a tab focused, press Ctrl+Home to go to the top of the page. The handler sees Home, activates the first tab, and prevents the page navigation. The same handler consumes Ctrl+End and Alt+Left where the browser delivers those shortcuts to the page. Only unmodified tab-navigation keys should be handled.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: missing modifier check
- confidence: sure

## Keyboard removal of a worktree loses the user's place
- where: src/react/stories/Workspace.stories.tsx:325 (WorktreeColumn)
- scenario: Add several worktrees, tab to the middle column's Remove button, and press Enter. Store removal unmounts the focused button and the story leaves focus at the document. A subsequent Tab can restart from the beginning instead of continuing with the remaining worktrees. Focus should move to a surviving adjacent control or back to Add worktree when there are no other removable columns.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: removal has no focus handoff
- confidence: sure

## Files read
src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 4 findings, files read: 4 -->
