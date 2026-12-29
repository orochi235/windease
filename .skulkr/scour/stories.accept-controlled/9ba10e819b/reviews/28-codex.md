## Changing the collapse policy resets the sidebar before visitors can compare policies
- where: src/react/stories/CollapsePolicy.stories.tsx:173 (SidebarThatShuts)
- scenario: Resize the sidebar, move Files to Main, then change the policy to compare what happens to the empty sidebar described in the walkthrough → the keyed provider rebuilds the store, puts Files back in the sidebar and resets the stored width to 220px. The walkthrough needs to tell visitors to select the policy before resizing or moving Files and repeat the gesture after each change.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: walkthrough omits the policy switch's workspace reset
- confidence: sure

## The grid collapse demo puts the right-hand drop target offscreen on phones
- where: src/react/stories/CollapsePolicy.stories.tsx:218 (Board)
- scenario: Open Grid Column That Shuts in a 390px phone viewport at its initial scroll position and follow the instructions to drag Card 2 into its right neighbor → the right column starts 485px into the grid, beyond the screen. The story uses a fixed 720px viewport and supplies no horizontal scrolling during the drag. The two neighboring destinations should be reachable during the drag the walkthrough describes.
- evidence: read
- severity: low
- fix: src/react/stories/collapse-policy.css
- size: function
- cause: fixed grid viewport without a fit or drag scrolling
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
