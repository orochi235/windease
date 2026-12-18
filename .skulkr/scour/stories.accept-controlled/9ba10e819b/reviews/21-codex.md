## Resizing can erase the empty main column as a drop destination
- where: src/react/stories/CollapsePolicy.stories.tsx:139 (Workspace)
- scenario: Drag Editor and Terminal into the sidebar, then focus the workspace seam and press End to grow the sidebar to its maximum. The main column has a 0px minimum as soon as it is empty, so it is squeezed to zero width. Picking up a pane leaves no main-column drop area. This happens even with the default drag-to-reopen policy because that policy only handles the sidebar. The main column should remain reachable while empty.
- evidence: read
- severity: medium
- fix: src/react/stories/CollapsePolicy.stories.tsx
- size: line
- cause: The unconditionally open main column loses its width floor when empty.
- confidence: sure

## The stay policy allows a seam gesture to eliminate the sidebar drop area
- where: src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)
- scenario: Select stay, move Files into the main column, then focus the workspace seam and press Home. The empty sidebar has no width floor, so the gesture writes a 0px width. Dragging Files back cannot reach the sidebar, and stay has no drag-time override to reopen it. The stay demo should leave enough room to accept a drop after a resize, as it does before resizing.
- evidence: read
- severity: medium
- fix: src/react/stories/CollapsePolicy.stories.tsx
- size: line
- cause: The empty-state width floor is zero even when the selected policy leaves the sidebar open.
- confidence: sure

## Keyboard reorder can drop focus out of the announcements toolbar
- where: src/react/stories/Announcements.stories.tsx:99 (Controls)
- scenario: Select Console, tab to “send to front,” and activate it with Enter. The store moves Console to position 1 and the rerender disables the currently focused native button. The story never moves DOM focus to another toolbar control, so focus can fall back to the document instead of staying in the toolbar as the instructions promise. Closing the last pane likewise disables the focused close button.
- evidence: read
- severity: medium
- fix: src/react/stories/Announcements.stories.tsx
- size: function
- cause: Action availability removes the currently focused control from keyboard focus.
- confidence: likely

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 3 findings, files read: 8 -->
