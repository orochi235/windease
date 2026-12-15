## Keyboard users can select tabs but cannot tear them out or dock them again
- where: src/react/stories/TearOut.stories.tsx:274 (Palette)
- scenario: Tab to Layers and use Enter or the arrow keys. The tab can be selected, but there is no keyboard action to float it. After a pointer user floats it and switches to the keyboard, the chip is a plain DragHandle div with no tab stop or keyboard action, so it cannot dock the palette.
- evidence: read
- severity: medium
- size: design
- cause: tear and dock are exposed only as pointer gestures
- confidence: sure

## Reordering an explicitly selected tab leaves the selected panel blank during the drag
- where: src/react/stories/TearOut.stories.tsx:209 (PanelStackTabs)
- scenario: Click Channels to give the stack an explicit activeId, then drag Channels along the tab strip without releasing. The stack preview keeps Channels placed, so useStack still reports Channels as selected, but Container makes the placed preview source transparent, inert and aria-hidden. The selected tab thus points at an inaccessible body and the stack appears empty during the reorder.
- evidence: read
- severity: low
- size: design
- cause: tab selection follows preview placements that include a suppressed drag source
- confidence: sure

## The tear-out tablist has no accessible name
- where: src/react/stories/TearOut.stories.tsx:240 (PanelStackTabs)
- scenario: Navigate to the stack by tablist in a screen reader. The group exposes its role and the individual tabs have names, but the group has no label identifying it as the panel stack.
- evidence: read
- severity: low
- size: line
- cause: tablist has no aria-label or aria-labelledby
- confidence: sure

## Inactive throttle controls reset the unthrottled demonstrations
- where: src/react/stories/Throttling.stories.tsx:303 (Bounce)
- scenario: Turn throttling off, run Bounce, then change dwellMs. The store builder ignores dwellMs in this mode, but the memo and Provider key still depend on it, so the visible panel and its log reset. ColdStartFlood has the same issue with notifyMs and the stagger controls after a flood, and TruthVsPublished with notifyMs or dwellMs during churn. Editing an inactive timing setting should preserve the passthrough run.
- evidence: read
- severity: low
- size: function
- cause: inactive settings are included in store and subtree identity
- confidence: sure

## Worktree panels cannot be reached or moved with the keyboard
- where: src/react/stories/Workspace.stories.tsx:352 (WorktreeZones)
- scenario: Add a worktree and press Tab through the story. The controls and Remove buttons can receive focus, but Editor and Notes cannot. The story installs neither a focus binding to supply a tab stop nor a keyboard-operable transfer action. A keyboard user can remove a worktree and rehome its entire contents, but cannot move a panel into a worktree or transfer one without deleting the column.
- evidence: read
- severity: medium
- size: design
- cause: worktree panel transfers are exposed only through pointer drag handles
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 5 findings, files read: 4 -->
