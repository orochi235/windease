## FillPane keeps every resize report for the lifetime of the story
- where: src/react/stories/Strip.stories.tsx:265 (FillPane)
- scenario: Repeatedly resize a sidebar by pointer or keyboard → the story retains every past width string and copies the entire array on each event, even though it only displays the count and latest report.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: line
- cause: unbounded history for a count and latest value
- confidence: sure

## SeamReach promises an End limit in rows where the seam can grow indefinitely
- where: src/react/stories/Strip.stories.tsx:1110 (SeamReach)
- scenario: Select the mixed row and change overflowMode to scroll, leaving resizeMode at redistribute and justify at start. Focus the seam after files and press End → files has a minimum but no maximum, so the scroll layout gives the seam unlimited rightward travel. The handle omits aria-valuemax and End leaves it in place, contrary to the story's instructions.
- evidence: read
- severity: low
- fix: src/react/stories/Strip.stories.tsx
- size: line
- cause: the instructions assume both travel endpoints are finite
- confidence: sure

## StrategyMap can stay stale when the store publishes before its effect subscribes
- where: src/react/stories/StrategyMap.tsx:150 (StrategyMap)
- scenario: Mount the map alongside a layout effect that hides a pane and calls the documented store.flushNow() to publish before paint → the map already drew that pane and has no subscription yet. It subscribes afterward without checking for a newer snapshot, so the hidden pane remains on the map until another store notification.
- evidence: read
- severity: low
- fix: src/react/stories/StrategyMap.tsx
- size: function
- cause: effect subscription misses updates between render and subscription
- confidence: sure

## Removing the final tab can lose keyboard focus on Safari
- where: src/react/stories/TabStack.stories.tsx:346 (ActiveActions)
- scenario: In Show and Fallback on Safari, leave one visible tab, keyboard-focus Hide, then click Close. Safari leaves focus on Hide when Close is clicked, so the clicked-button identity check skips focusing the status. Both buttons disappear and focus falls out of the story controls instead of landing on No visible tabs.
- evidence: read
- severity: low
- fix: src/react/stories/TabStack.stories.tsx
- size: line
- cause: the focus handoff only checks the clicked button
- confidence: likely

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 4 findings, files read: 4 -->
