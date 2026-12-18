## The stay policy demo lets an empty sidebar lose its drop target
- where: src/react/stories/CollapsePolicy.stories.tsx:128 (Workspace)
- scenario: Choose stay, drag Files into Main, and use Home on the workspace seam. The empty sidebar's minimum drops to zero, so the seam can store a width of zero. Dragging Files back then has no sidebar area to hit, even though stay is the mode intended to leave the empty sidebar available. Keep a usable minimum for an empty sidebar when the policy leaves it open.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the resize floor depends on occupancy alone
- confidence: sure

## The capped content-width story gives its second note zero width
- where: src/react/stories/ContentSizing.stories.tsx:233 (makeNoteRow)
- scenario: Open Capped Content Width and toggle the 140px cap. The second pane contains “The rest of the row,” but its node has no extent request and the strip omits fill and defaultItemSize. Strip resolves the sibling to zero width in both cap states, leaving its text to overflow a zero-width pane instead of putting the remaining row space beside the measured note.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the strip leaves fill disabled for an unsized sibling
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
