## Top-anchored Repel windows are clipped to slivers
- where: src/react/stories/Repel.stories.tsx:87 (RepelZone)
- scenario: With unbounded drift and the default 8px gap, choose a top anchor and add two windows. Both request y=12. Repel chooses the 80px upward move before the equally close downward move, placing the second at y=-68. The clipping zone leaves roughly 4px of its 72px height visible, so the second window's title and the gap the demo asks the reader to observe vanish. The story should expose the displaced window.
- evidence: read
- severity: medium
- size: line
- cause: clipping a strategy that places outside the viewport
- confidence: sure

## A second vertical split loses the group that Unsplit should dissolve
- where: src/react/stories/SplitOperation.stories.tsx:107 (splitY)
- scenario: Click split y twice with strict mode off, then click unsplit. The first click creates g1. The second succeeds by flattening into g1, so g2 is never registered. The handler still replaces lastGroup with g2, and unsplit silently does nothing even though g1 can be dissolved.
- evidence: read
- severity: medium
- size: line
- cause: treating flatten success as group creation
- confidence: sure

## Horizontal splits can create groups the Unsplit button never tracks
- where: src/react/stories/SplitOperation.stories.tsx:90 (splitX)
- scenario: Click split y, then split x. The second action wraps the last panel in a new horizontal group inside the first group. Unsplit targets the older vertical group because splitX never updates lastGroup, so it dissolves that group and leaves the newest horizontal split intact.
- evidence: read
- severity: medium
- size: function
- cause: missing group tracking on the x path
- confidence: sure

## The scroll-offset toggle cannot demonstrate a different arrow destination
- where: src/react/stories/Scrolling.stories.tsx:204 (ScrollAwareNavigation)
- scenario: Scroll to the bottom, click Pane 7, then press ArrowUp, as directed. With the checkbox checked or unchecked, Pane 6 is the nearest pane above it. All eight panes are ordinary siblings in a single column and move by the same offset, which cancels when the resolver subtracts their centers. The measured root origin also follows the external scroller without scrollRef. The story promises a different destination but supplies no pane whose relative geometry changes.
- evidence: read
- severity: medium
- size: design
- cause: navigation demonstration uses only uniformly translated candidates
- confidence: sure

## The grid squeeze walkthrough gives the wrong row height
- where: src/react/stories/Scrolling.stories.tsx:426 (GridOverflowModes)
- scenario: Select squeeze with the story's default fixture. Four rows in 284px share 284 minus 16px of padding and 24px of gaps, leaving 61px per row. The walkthrough says each row is 65px.
- evidence: read
- severity: low
- size: line
- cause: row height calculation omits the outer padding
- confidence: sure

## The destroy-lock walkthrough promises protection in both seam directions
- where: src/react/stories/SeamBury.stories.tsx:128 (DestroyOnOvershoot)
- scenario: Starting with all three panes open, push the seam to Console's left toward Preview until Preview hits its floor, then another 24px. The shrinking pane is Preview, which is unlocked, so the seam can arm and destroy it. The walkthrough says this seam refuses to arm however far it is pushed, although the protection applies when pushing toward Console.
- evidence: read
- severity: low
- size: line
- cause: seam-wide wording for a lock on one pane
- confidence: sure

## Stack labels keep claiming the requested heights after the panes shrink
- where: src/react/stories/Stack.stories.tsx:40 (Stack)
- scenario: Set both gap and padding to 32 using the story controls. The 500px viewport leaves 372px after two gaps and two padding edges, so strip scales the 420px of requested heights down. The labels still say h=80px, h=140px and h=200px. The labels should identify those numbers as preferred heights or show the rendered heights.
- evidence: read
- severity: low
- size: line
- cause: preferred dimensions labeled as actual dimensions
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 7 findings, files read: 7 -->
