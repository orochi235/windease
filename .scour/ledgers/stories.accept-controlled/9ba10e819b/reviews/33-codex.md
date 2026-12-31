## Widening the shelf makes two pinned badges paint over one another
- where: src/react/stories/ContentSizing.stories.tsx:371 (WithheldCard)
- scenario: Open Withheld Card and click Widen. Both examples place their large card and render the same badge at the same fixed viewport coordinates. Only one badge can be seen, so the story cannot visually show that each host restored its badge.
- evidence: read
- severity: low
- fix: src/react/stories/content-sizing.css
- size: line
- cause: shared fixed viewport coordinates
- confidence: sure

## The imperative width-only example leaves its root unshown
- where: src/react/stories/ContentSizing.stories.tsx:304 (WidthOnlyFill)
- scenario: Open Width Only Fill. The first example registers the fill-row root and shows its pane, but never shows the root itself. The explicit Container currently draws the pane because it tolerates a newly mounted parent. The store still records the root in its initial lifecycle state, so this example omits the required show step for an imperatively created container.
- evidence: read
- severity: low
- size: line
- cause: missing showNode call for the root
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
