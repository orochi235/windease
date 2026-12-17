## Repel reports a negative gap while laying windows out with the default gap

- where: src/react/stories/Repel.stories.tsx:160 (RepelZone)
- scenario: Enter -5 in the numeric Gap control and add two windows at Center. The story says they keep -5px from one another, but the strategy rejects that gap and keeps its default spacing. The readout should describe the spacing actually applied.
- evidence: read
- severity: low
- fix:
- size: function
- cause: readout uses the raw arg while layout validates it
- confidence: sure

## Touch Hold says scrolling is disabled even when a swipe starts between songs

- where: src/react/stories/Reorder.stories.tsx:227 (TouchHold)
- scenario: In touch emulation, choose the unset option and start a vertical swipe in the phone's 8px side padding or a 4px gap between songs. The list scrolls because the touch claim applies only to the song wrappers. The option says the entire list cannot scroll by touch.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mode label describes the scroller instead of the drag sources
- confidence: sure

## Vertical overflow stories can introduce horizontal scrolling

- where: src/react/stories/Scrolling.stories.tsx:175 (ScrollAwareNavigation), src/react/stories/Scrolling.stories.tsx:242 (DragToTheEdgeToScroll), src/react/stories/Scrolling.stories.tsx:300 (PresetDragToTheEdgeToScroll), src/react/stories/Scrolling.stories.tsx:402 (GridOverflowModes)
- scenario: Open a dock story, or select scroll in Grid Overflow Modes, in a browser with a 17px classic scrollbar. The vertical scrollbar reduces the 300px or 460px scrollport to 283px or 443px. The fixed 284px or 444px layout creates a horizontal scrollbar despite the fixture only demonstrating vertical overflow. The layout should fit the available width.
- evidence: read
- severity: low
- fix: src/react/stories/capabilities.css
- size: function
- cause: fixed 16px allowance for the vertical scrollbar
- confidence: sure

## The destroy story's keyboard directions can lead to a seam that cannot arm

- where: src/react/stories/SeamBury.stories.tsx:123 (DestroyOnOvershoot)
- scenario: Follow the instruction to tab to a seam and press Right on the Preview–Console seam. This shrinks Console, which is destroy-locked, so the seam stops at its floor and Enter does nothing. The recipe needs to identify the Editor–Preview seam for Right or specify Left on the Preview–Console seam.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the instructions leave the seam unspecified
- confidence: sure

## The split story enables Unsplit when there is no group to dissolve

- where: src/react/stories/SplitOperation.stories.tsx:183 (SplitAndUnsplit)
- scenario: Open the story and click split x. The new pane joins the root's horizontal strip directly, so there is no group ID to record. Unsplit still looks actionable, but each click silently does nothing. It should be unavailable while the story has no group to dissolve.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the button ignores whether a live split group exists
- confidence: sure

## Files read

src/react/stories/RecursiveZones.stories.tsx
src/react/stories/Reorder.stories.tsx
src/react/stories/Repel.stories.tsx
src/react/stories/Scrolling.stories.tsx
src/react/stories/SeamBury.stories.tsx
src/react/stories/SplitOperation.stories.tsx
src/react/stories/Stack.stories.tsx
<!-- done: 5 findings, files read: 7 -->
