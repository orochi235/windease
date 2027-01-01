## Leaving Width Only Fill unregisters the imperative pane twice
- where: src/react/stories/ContentSizing.stories.tsx:311 (WidthOnlyFill)
- scenario: Open Width Only Fill, then switch to another Ladle story. The Zone binding's insertion-effect cleanup unregisters the zone and cascades to its imperative child before the story's passive-effect cleanup runs. That cleanup calls unregisterNode on the already removed child and throws NodeNotFoundError. Switching stories should tear down cleanly.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: unconditional child cleanup after parent cascade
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
