## Adding a second window at a top corner almost entirely clips it
- where: src/react/stories/Repel.stories.tsx:89 (RepelZone)
- scenario: In Repel with default gap and unbounded drift, select the top-left anchor and click Add a window twice. The first window starts at y=12. The nearest free spot for the second is 80px upward (versus 128px sideways), leaving only 4px of its 72px height inside the clipped stage. The demo should let the user see the displaced window.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clipped viewport around an unbounded placement strategy
- confidence: sure

## The touch playlist scrolls into empty space instead of revealing more rows
- where: src/react/stories/Reorder.stories.tsx:203 (makePhoneStore)
- scenario: Open Touch Hold and swipe up over a song. Without an explicit viewport, Container measures the 320px-tall scrollRef. The strip's default squeeze mode fits all 16 rows into that height, leaving about 16px per row after the 4px gaps. The 764px CSS content box still scrolls, so the user can scroll every song out of view and reach a blank list. The 44px rows should extend below the initial viewport so scrolling reveals later songs.
- evidence: read
- severity: medium
- fix: src/react/stories/reorder.css
- size: function
- cause: squeeze layout inside a manually oversized scroll surface
- confidence: sure

## Toggling scroll reporting does not demonstrate a change in arrow navigation
- where: src/react/stories/Scrolling.stories.tsx:195 (ScrollAwareNavigation)
- scenario: Scroll to the bottom, click Pane 7 and press Up, then repeat with the checkbox cleared. The scroll is outside Container, so its measured origin already follows that outer scroll. Even a uniform difference in the published origin would leave the relative positions of these eight siblings unchanged. Both runs choose Pane 6, despite the instructions promising a different destination.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one uniformly translated set of navigation targets
- confidence: sure

## Grid Overflow Modes reports the wrong row height in squeeze mode
- where: src/react/stories/Scrolling.stories.tsx:426 (GridOverflowModes)
- scenario: Open the story in its default squeeze mode. The help text says rows are 65px, but the 284px height minus two 8px padding bands and three 8px gaps leaves 244px for four 61px rows.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incorrect row height in instructions
- confidence: sure

## The seam beside Console can arm when dragged toward Preview
- where: src/react/stories/SeamBury.stories.tsx:128 (DestroyOnOvershoot)
- scenario: On the default workbench, drag the Preview–Console seam left until Preview reaches 80px, then continue past the threshold and release. Preview is destroyed. The instructions say this seam refuses to arm however far it is pushed, but Console's destroy lock only protects Console when the same seam is dragged right.
- evidence: read
- severity: low
- fix:
- size: line
- cause: instructions apply a pane lock to both drag directions
- confidence: sure

## The seam stories tell users to release at a distance that has not armed the gesture
- where: src/react/stories/SeamBury.stories.tsx:118 (DestroyOnOvershoot), src/react/stories/SeamBury.stories.tsx:251 (HideOnOvershoot)
- scenario: Push precisely 24px beyond Preview's or Sidebar's floor as instructed, then release. The gesture requires strictly more than 24px and stays unarmed at 24px, so the pane remains open.
- evidence: read
- severity: low
- fix:
- size: line
- cause: instructions describe a strictly greater threshold as inclusive
- confidence: sure

## A second vertical split leaves the Unsplit button with no target
- where: src/react/stories/SplitOperation.stories.tsx:101 (splitY)
- scenario: Click split y twice, then unsplit. The first click wraps the initial pane in a vertical group. The second click flattens its new pane into that existing group, but replaces lastGroup with the unused group ID. Unsplit does nothing even though the original vertical group remains available to dissolve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: records a proposed group ID even on a flattened split
- confidence: sure

## A horizontal split inside a vertical group leaves Unsplit pointing at the outer group
- where: src/react/stories/SplitOperation.stories.tsx:90 (splitX)
- scenario: Click split y, then split x, then unsplit. The horizontal split wraps the last pane in a new inner group because its parent runs vertically. The story does not record that group, so Unsplit dissolves the earlier vertical group and leaves the most recently created horizontal group in place.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: horizontal split never records the group it creates
- confidence: sure

## The stack's displayed heights become wrong at high gap and padding
- where: src/react/stories/Stack.stories.tsx:40 (Stack)
- scenario: Set gap and padding to 32 with the story controls. The 500px viewport leaves 372px for 420px of preferred heights, so the strip shrinks all three panes. The labels still read h=80px, h=140px and h=200px. They should identify those numbers as preferred heights or display the rendered heights.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preferred sizes are labeled as pane heights
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 9 findings, files read: 7 -->
