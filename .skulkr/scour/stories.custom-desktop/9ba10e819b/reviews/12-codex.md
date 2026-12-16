## Closing the pane on the left can remove the keyboard user's focused seam
- where: src/react/stories/CustomSeam.stories.tsx:195 (GripSeam)
- scenario: Focus the seam after Files, press Left until Files is armed, then press Enter. The strip keys that seam by Files, so destroying Files unmounts the focused separator and leaves focus on the document. The Editor–Terminal seam is still available and should receive focus so the keyboard user can continue.
- evidence: read
- severity: medium
- size: function
- cause: destroy commit has no focus handoff when the separator key disappears
- confidence: sure

## The custom separator cannot jump to either advertised endpoint by keyboard
- where: src/react/stories/CustomSeam.stories.tsx:188 (GripSeam)
- scenario: Tab to the Files–Editor separator and press Home or End. It exposes a minimum and maximum as a focusable separator, but only Left and Right change its value, so the endpoint keys can scroll the page instead of moving the seam as they do on the built-in separator.
- evidence: read
- severity: low
- size: function
- cause: custom key handler omits endpoint commands
- confidence: sure

## The remove button initially removes the first-created imperative panel
- where: src/react/stories/DeclarativePlayground.stories.tsx:120 (MixedProvenance)
- scenario: Open the story and click “− last imperative” once. Initial sorting puts imp-2, which declares order 15, ahead of imp-1, which has no order. The handler walks layout order backwards and deletes imp-1, disabling the mutation demo for it, although imp-2 was the last panel added.
- evidence: read
- severity: low
- size: function
- cause: deletion uses layout order as creation order
- confidence: sure

## Behavior describes icon minimize as rolling the window up in place
- where: src/react/stories/Desktop.stories.tsx:369 (BehaviorZone)
- scenario: Set the Behavior story's minimize mode to icon and press win-1's minimize button. Its window disappears from its original position and becomes an icon in the configured corner, while the instructions still say the control rolls it up. The instructions should describe the selected minimize mode.
- evidence: read
- severity: low
- size: line
- cause: static help text assumes shade mode
- confidence: sure

## The Raise Policy counter buttons are named only by their current numbers
- where: src/react/stories/Desktop.stories.tsx:453 (RaiseWindow)
- scenario: Navigate by button with a screen reader in Raise Policy. All three controls start with the accessible name “0”, and pressing one changes its name to “1”. The control should have a stable action name identifying its window, with the count exposed as its value or description.
- evidence: read
- severity: low
- size: line
- cause: count doubles as the button's accessible name
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 5 findings, files read: 5 -->
