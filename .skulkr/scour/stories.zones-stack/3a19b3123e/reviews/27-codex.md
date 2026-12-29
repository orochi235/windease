## The Desktops switcher accepts window drops onto page buttons
- where: src/react/stories/Pages.stories.tsx:203 (Desktops)
- scenario: On desktop 1, drag Photos from the inbox and release it over the Page 2 button → the button is inside the desk's drop target, so Photos lands on desktop 1. The Flowed story explicitly refuses drops over the same switcher controls. The desktop switcher should also leave the drag source in place when a drop hits a page button.
- evidence: read
- severity: low
- fix: src/react/stories/Pages.stories.tsx
- size: function
- cause: the desk target omits the page-control hit test
- confidence: sure

## Files read

src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 1 findings, files read: 7 -->
