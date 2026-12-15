## Close and move are enabled before a pane is selected
- where: src/react/stories/Announcements.stories.tsx:77 (Controls)
- scenario: Open the story and focus or click “close focused” or “move to the other dock” before selecting a pane, or after closing the last pane → both controls appear available and consume a tab stop, but activating them silently does nothing. Their enabled state should follow whether there is a pane to act on, as the reorder button's does.
- evidence: read
- severity: low
- size: line
- cause: missing selection guard on the buttons
- confidence: sure

## Decimal tuning values are applied while the inputs report them as invalid
- where: src/react/stories/AffordanceTuning.stories.tsx:112 (Tuning)
- scenario: Enter 1.5 as the key step or 4.5 as the hit pad → the browser reports a number-input step mismatch because the omitted step defaults to 1. The story still installs the fractional value and leaves it in the textbox on blur. The inputs should accept the same values the story applies.
- evidence: read
- severity: low
- size: line
- cause: implicit integer input step with fractional parsing
- confidence: sure

## Add and remove cards stay enabled at the count limits
- where: src/react/stories/Channels.stories.tsx:77 (RecedingRow)
- scenario: Click “add card” four times from the initial five, then click it again → the enabled button does nothing at nine cards. “Remove card” has the same silent no-op at two. Disable the relevant control at its limit so the story shows which changes are available.
- evidence: read
- severity: low
- size: line
- cause: count clamps without matching button state
- confidence: sure

## The controlled placement instructions promise proposals beyond the seam's travel
- where: src/react/stories/Controlled.stories.tsx:90 (Placement)
- scenario: Uncheck “commit what the seam proposes,” grab the seam, and drag left until the proposed width reaches zero. Continue dragging farther left → the proposal stops changing because the resize target clamps at the floor, even as pointermove events continue. The instructions promise a proposal on every pointermove and should describe proposals within the seam's travel.
- evidence: read
- severity: low
- size: line
- cause: unconditional pointermove claim for a bounded gesture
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

<!-- done: 4 findings, files read: 8 -->
