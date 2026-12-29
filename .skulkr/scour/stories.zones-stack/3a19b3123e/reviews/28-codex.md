## Desktop page buttons accept window drops
- where: src/react/stories/Pages.stories.tsx:203 (Desktops)
- scenario: Drag Photos from the inbox and release it on the button for page 2 while page 1 is shown. The button sits inside the registered desktop target, so the window moves onto page 1. The page control should leave the window in the inbox, as the Flowed story's page controls do for a tile.
- evidence: read
- severity: low
- fix:
- size: function
- cause: desktop drop resolution does not exclude the page buttons
- confidence: sure

## The Pages stories place controls and drag targets outside a narrow viewport
- where: src/react/stories/Pages.stories.tsx:194 (Desktops)
- scenario: Open the stories in a 360px-wide phone preview. Desktops uses a fixed 760px row with a 200px inbox and a 16px gap. The later page buttons and windows such as Notes on page 3 are beyond the viewport, and a touch drag started in the inbox cannot scroll the page to reach the off-screen part of the desk. Flowed also uses a fixed 440px canvas at line 304, putting its right-hand tile column outside that viewport.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: function
- cause: fixed-width story containers without a narrow-screen layout
- confidence: sure

## An invalid capacity edit silently removes the current limit
- where: src/react/stories/Playground.stories.tsx:402 (ZoneControls)
- scenario: Set Sidebar's maxItems to 2 so the starting pair fills it and Add Widget is disabled. Replace 2 with 2.5 or 0. The handler translates the invalid value into the same undefined patch as an intentional clear, deletes the cap, and enables Add Widget. An invalid replacement should leave the last valid cap in place.
- evidence: read
- severity: low
- fix:
- size: function
- cause: invalid and intentionally empty input share the configuration deletion path
- confidence: sure

## Files read

src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 3 findings, files read: 7 -->
