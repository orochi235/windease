## Fill Pane retains an unbounded history of resize messages
- where: src/react/stories/Strip.stories.tsx:265 (FillPane)
- scenario: Keep adjusting a seam by pointer or keyboard → every completed resize appends a string and copies the entire previous log, so retained memory and append cost grow throughout the session. The story only displays the total and most recent message, which can be stored in constant space.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: append-only state for a count and last value
- confidence: sure

## Seam Reach hides the resize handles the story asks users to drag
- where: src/react/stories/Strip.stories.tsx:1078 (SeamReachRow)
- scenario: Select the crowded or stepped overlap row → the panes have no gap and the seam draws as a transparent overlay. The story asks users to drag a seam but provides no visible grip to locate with a mouse or touch. The visible seam rules in strip.css only apply inside a strip-stage wrapper, which this story lacks.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing seam styling scope
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 2 findings, files read: 4 -->
