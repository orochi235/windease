## WidthOnlyFill leaves its imperative container in the mounting state
- where: src/react/stories/ContentSizing.stories.tsx:303 (WidthOnlyFill)
- scenario: Open Width Only Fill → the store-driven root is registered but never shown. Its child gets `showNode`, while its parent remains in the mounting state. The example should show the root via the same lifecycle API as the other store-driven examples before demonstrating its child's measured layout.
- evidence: read
- severity: low
- size: line
- cause: missing root showNode call
- confidence: sure

## Leaving WidthOnlyFill unregisters its imperative child twice
- where: src/react/stories/ContentSizing.stories.tsx:311 (WidthOnlyFill)
- scenario: Open Width Only Fill and then select another story → the Zone's insertion-effect teardown unregisters the zone and cascades over its imperative child. The story's passive-effect cleanup then calls `unregisterNode` for that missing child and throws `NodeNotFoundError`. Leaving the story should complete without an error.
- evidence: read
- severity: medium
- size: line
- cause: passive cleanup duplicates the Zone cascade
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
