## Keyboard reordering drops focus from the toolbar
- where: src/react/stories/Announcements.stories.tsx:99 (Controls)
- scenario: Select Console, Tab to “send to front,” and press Enter. The reorder makes Console first and immediately disables the button holding keyboard focus. The browser can no longer keep focus on that button, despite the story promising that keyboard focus stays in the toolbar. Focus should move to an available toolbar control if the activated control becomes unavailable.
- evidence: read
- severity: medium
- size: function
- cause: disabling the focused control without handing focus off
- confidence: sure

## Refilling a resized empty sidebar can leave its panes clipped below the occupied minimum
- where: src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)
- scenario: Choose stay, move Files to Main, and shrink the empty sidebar to about 24px with the seam. Drop Files back onto the sidebar. The seam stored an explicit 24px width, so the newly occupied sidebar still renders at 24px even after its hints change to a 72px minimum. The inner strip's padding leaves only 8px for the Files pane. The story should keep the pane reachable when the sidebar is refilled. The same occupancy-dependent floor is used for Main.
- evidence: read
- severity: medium
- size: line
- cause: the minimum drops to zero while empty and an explicit size can render below a later minimum
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 2 findings, files read: 8 -->
