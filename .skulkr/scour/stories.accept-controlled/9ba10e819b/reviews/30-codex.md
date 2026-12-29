## The canvas example leaves its root in the mounted lifecycle state
- where: src/react/stories/CanvasHost.stories.tsx:26 (makeStore)
- scenario: Opening the story shows the tiles and attaches the container even though its registered scene node never becomes visible. A host following the example and calling hideNode on the scene to hide the canvas gets a no-op because hideNode only transitions visible nodes.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: missing showNode call for the scene root
- confidence: sure

## The content-sizing examples leave both roots unable to hide
- where: src/react/stories/ContentSizing.stories.tsx:25 (makeDock), src/react/stories/ContentSizing.stories.tsx:226 (makeNoteRow)
- scenario: Both store-driven examples render children under a root that remains mounted. A host following either setup and calling hideNode on the dock or note row gets a no-op and the content stays on screen. The root needs the same showNode transition the examples give each child.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: missing showNode calls for the roots
- confidence: sure

## Changing the collapse policy silently resets the board
- where: src/react/stories/CollapsePolicy.stories.tsx:150 (SidebarThatShuts)
- scenario: Drag Files into Main to leave the sidebar empty, then select a different collapse policy to compare its treatment of that empty sidebar. The select rebuilds the store and remounts Workspace, which puts Files back in the sidebar and resets its width to 220px. Applying the selected policy to the existing board would let the user compare the same empty state and retain their seam changes.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: policy selector replaces and reseeds the entire store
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

<!-- done: 3 findings, files read: 8 -->
