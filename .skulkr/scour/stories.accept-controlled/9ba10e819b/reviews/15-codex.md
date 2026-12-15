## Close and move remain enabled when there is no focused pane
- where: src/react/stories/Announcements.stories.tsx:77 (Controls)
- scenario: Open Live Region before selecting a pane, or close the last pane. Both close and move remain enabled and keyboard-focusable, but their handlers silently do nothing because there is no focused ID. Disable the two controls while their target is unavailable, as the reorder control already does.
- evidence: read
- severity: low
- fix: src/react/stories/Announcements.stories.tsx
- size: line
- cause: missing focus guard on button availability
- confidence: sure

## Fractional affordance values are applied but marked invalid by the inputs
- where: src/react/stories/AffordanceTuning.stories.tsx:110 (Tuning), src/react/stories/AffordanceTuning.stories.tsx:122 (Tuning)
- scenario: Enter 1.5 as the keyboard step, as e2e/affordance-tuning.spec.ts does. The story applies a 1.5px step and preserves the value on blur, but the number input's implicit step of 1 leaves it in native stepMismatch. The hit pad has the same mismatch for fractional values it applies. Declare a step that admits the supported fractional values.
- evidence: read
- severity: low
- fix: src/react/stories/AffordanceTuning.stories.tsx
- size: line
- cause: implicit integer step on fractional inputs
- confidence: sure

## The channels row clips the last card's right border and every card's bottom border
- where: src/react/stories/Channels.stories.tsx:92 (RecedingRow)
- scenario: Open the default five-card row. The strategy draws the last card through x=720 and every card through y=140. The preset renders a 720×140 border-box with a 1px border on every side from stories/windease.css, so the overflow clip gives the cards only 718×138 interior pixels. The outer edge of the last card and the bottom edges of the row are cut off. Give the layout the actual interior dimensions or size the framed zone around its layout viewport.
- evidence: read
- severity: low
- fix: src/react/stories/Channels.stories.tsx
- size: line
- cause: fixed layout viewport includes the outer border
- confidence: sure

## The second gutter can pin Palette 2 with no way to restore its content sizing
- where: src/react/stories/ContentSizing.stories.tsx:78 (ContentSizedDock)
- scenario: Resize the gutter between Palettes 2 and 3. The strip stores an explicit height on Palette 2 and that height takes precedence over measurement. The story's only release button always clears Palette 1, so Palette 2 stays pinned until the story is reloaded. Offer release for the measurable panes the demo lets the user pin.
- evidence: read
- severity: low
- fix: src/react/stories/ContentSizing.stories.tsx
- size: function
- cause: release action hard-coded to one of two resizable panes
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
