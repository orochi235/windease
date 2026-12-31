## Leaving Width Only Fill unregisters a pane twice
- where: src/react/stories/ContentSizing.stories.tsx:311 (WidthOnlyFill)
- scenario: Open Width Only Fill and navigate to another Ladle story. The Zone binding's insertion-effect cleanup unregisters the zone and cascades to its imperative pane. The story's passive-effect cleanup then calls unregisterNode on that same pane and throws NodeNotFoundError. Navigating away should complete normally.
- evidence: read
- severity: medium
- fix: src/react/stories/ContentSizing.stories.tsx
- size: line
- cause: passive cleanup assumes the child survived its parent's cascade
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
