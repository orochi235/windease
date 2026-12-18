## Refusing resize proposals makes the bound demonstration depend on event size
- where: src/react/stories/Controlled.stories.tsx:88 (Placement)
- scenario: Untick “commit what the seam proposes,” then drag the seam left from 220px past the container edge with successive 8px pointer moves. Each move proposes 212px from the same committed 220px width. The proposed width never reaches the minimum despite the pointer crossing it, and a smaller next move can change the proposal. The hint promises that the seam can reach a bound and keep proposing that width with committing disabled.
- evidence: read
- severity: low
- size: line
- cause: the hint describes accumulated travel, while a refused proposal leaves the live width unchanged and the next event supplies only its own delta
- confidence: sure

## The Refusing zone displays an invalid acceptPolicy example
- where: src/react/stories/AcceptPolicy.stories.tsx:165 (Board)
- scenario: Copy the zone's displayed `acceptPolicy: false` setting to a Zone to reproduce its refusal. The prop requires a function, so the literal does not typecheck. The working example passes `refuseEverything`, so the displayed setting should show that the callback returns false.
- evidence: read
- severity: low
- size: line
- cause: the setting label shows the callback result as the prop value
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
