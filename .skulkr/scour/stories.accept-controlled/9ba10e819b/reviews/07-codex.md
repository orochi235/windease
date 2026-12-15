## Re-enabling announcements restores a stale message about an earlier action
- where: src/react/stories/Announcements.stories.tsx:122 (LiveRegion)
- scenario: Send Console to the front to produce a message, switch announce off, move Console to the other dock, then switch announce on. The visible live region comes back with the old reorder message despite the last action being a move. It should come back empty and display the next event.
- evidence: read
- severity: low
- fix: src/react/focus/FocusProvider.tsx
- size: line
- cause: disabling announcements removes the region but retains its last message
- confidence: sure

## Receding cards receive higher stacking levels as they fade
- where: src/react/stories/Channels.stories.tsx:37 (recedeStrategy.layout)
- scenario: Open Receding Row with its default five cards. Card 1 is fully opaque and Card 5 fades to 0.20, but the strategy returns z=0 for Card 1 and z=100 for Card 5. The preset maps larger z to a higher CSS stacking level, placing the farthest card in front in the stacking order. The story's placement output should put the more opaque cards above the receded cards.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: fade depth is used directly as stacking height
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
