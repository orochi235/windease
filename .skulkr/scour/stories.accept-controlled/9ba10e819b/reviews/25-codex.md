## Changing the sidebar collapse policy discards the experiment's layout
- where: src/react/stories/CollapsePolicy.stories.tsx:151 (SidebarThatShuts)
- scenario: Resize the sidebar, drag Files into Main, then pick another policy to see how it treats that empty sidebar. The selector remounts the workspace with a fresh store, putting Files back in the sidebar and restoring its width to 220. The policy should be applied to the existing empty sidebar and its saved width so the user can compare the policies on the same layout.
- evidence: read
- severity: low
- fix: src/react/stories/CollapsePolicy.stories.tsx
- size: function
- cause: policy selection replaces the seeded store and remounts its provider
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

<!-- done: 1 findings, files read: 8 -->
