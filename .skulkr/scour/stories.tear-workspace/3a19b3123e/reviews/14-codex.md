## The tear-out tab list has no accessible name
- where: src/react/stories/TearOut.stories.tsx:240 (PanelStackTabs)
- scenario: Navigate to the panel stack with a screen reader. The tab list exposes individual names such as Layers and Channels, but the list itself has no visible label association or accessible name to identify the group.
- evidence: read
- severity: low
- fix: src/react/stories/TearOut.stories.tsx
- size: line
- cause: unlabeled tablist
- confidence: sure

## A torn-out palette has no keyboard action to dock it
- where: src/react/stories/TearOut.stories.tsx:274 (Palette)
- scenario: Tear out Channels and then use the keyboard to put it back. The only docking control is a DragHandle rendered as a div with pointer listeners. It cannot be reached or activated with Tab and Enter, and the tab strip has no equivalent docking action.
- evidence: read
- severity: medium
- fix: src/react/stories/TearOut.stories.tsx
- size: design
- cause: docking offered only through a pointer grip
- confidence: sure

## Worktree panels are skipped by keyboard navigation
- where: src/react/stories/Workspace.stories.tsx:386 (WorktreeZones)
- scenario: Open Worktree Zones, add a worktree, then Tab past its Remove button. Neither Editor nor Notes gets a tab stop. This story mounts no FocusProvider, starts with no focused node, and uses Container wrappers with tabIndex -1 and DragHandle divs for the panel content. A keyboard user cannot enter the panel area as they can in Roots in the Host's Layout.
- evidence: read
- severity: medium
- fix: src/react/stories/Workspace.stories.tsx
- size: function
- cause: missing focus and geometry providers
- confidence: sure

## Removing a worktree drops keyboard focus to the document
- where: src/react/stories/Workspace.stories.tsx:325 (WorktreeColumn)
- scenario: Add two worktrees, Tab to Remove worktree 1, and press Enter. The callback unregisters the column and React removes the focused button without focusing any surviving control. Focus falls back to the document instead of staying in the worktree controls.
- evidence: read
- severity: low
- fix: src/react/stories/Workspace.stories.tsx
- size: function
- cause: no focus handoff when deleting the focused control
- confidence: sure

## The coat-hook and shoe-horn silhouette ends above the declared ground line
- where: src/react/stories/board-art.ts:65 (MOTIFS.hook)
- scenario: Draw a generated Coat Hook or Shoe Horn card. Its motif ends at y = 80, leaving the bottom fifth of the motif box empty even though the art renderer anchors the box at y = 100 and the motif contract says the silhouette sits on that line.
- evidence: read
- severity: low
- fix: src/react/stories/board-art.ts
- size: line
- cause: path coordinates omit the ground offset
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts

<!-- done: 5 findings, files read: 4 -->
