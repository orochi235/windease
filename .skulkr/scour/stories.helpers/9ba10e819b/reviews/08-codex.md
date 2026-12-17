## The 60px drift control cannot demonstrate a limited move
- where: src/react/stories/Repel.stories.tsx:172 (Repel.argTypes)
- scenario: Leave the gap at 8px, select 60px drift, and add two windows at Center. The 120×72px windows need at least 80px of travel to separate, so the second window stays exactly on the first as it does at 0px drift. Different anchors are already far enough apart at the default gap. The limited setting should let the second window move and still show some later window staying put when the limit is exhausted.
- evidence: read
- severity: low
- size: line
- cause: drift preset below the shortest escape distance
- confidence: sure

## Repel reports a negative gap while laying out with the default gap
- where: src/react/stories/Repel.stories.tsx:160 (RepelZone)
- scenario: Enter -1 in Ladle's numeric gap control and add two windows at Center. The story says the windows keep -1px from one another. The strategy rejects the negative gap and separates them by 8px. The story should display the effective gap or constrain the control to supported values.
- evidence: read
- severity: low
- size: line
- cause: help text interpolates the raw control value
- confidence: sure

## Unsplit silently does nothing after a horizontal split at the root
- where: src/react/stories/SplitOperation.stories.tsx:136 (unsplit)
- scenario: Open the story, click split x, then click unsplit. The root is already an x strip, so split inserts p2 in the root without creating the supplied group. The unsplit button stays enabled, but its group stack is empty and pressing it has no effect or feedback. The control should indicate that there is no group to dissolve.
- evidence: read
- severity: low
- size: function
- cause: unsplit availability is never reflected in the control
- confidence: sure

## The edge-scroll example gives a stale drop-registration rule
- where: src/react/stories/Scrolling.stories.tsx:198 (RAMPS)
- scenario: Follow the story as an integration example and pass edgeScroll as an inline object to Container. The comment says this re-registers the drop target on every render. useDropIntentTarget creates a stable registration and reads the current edgeScroll through a getter backed by useCommittedOptions, so changing the object alone updates the ramp without re-registering.
- evidence: read
- severity: low
- size: line
- cause: comment describes an older registration dependency
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx

<!-- done: 4 findings, files read: 7 -->
