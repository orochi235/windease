## Preset detail tabs intercept browser shortcut keys
- where: src/react/stories/presetCode.tsx:314 (PresetCode)
- scenario: With a Preset details tab focused below the fold on Windows, press Ctrl+Home to scroll to the top of the page. The handler prevents the default and activates Properties instead. Only an unmodified Home should select the first tab, as in moveTab.
- evidence: read
- severity: medium
- size: line
- cause: no modifier guard
- confidence: sure

## Horizontal tab arrows run backwards under RTL
- where: src/react/stories/tab-keys.ts:14 (moveTab)
- scenario: Set dir="rtl" on the Tabs and Side horizontal strip, using the same setup as the Tear Out RTL browser test. Flex lays out the buttons right to left. From the middle tab, ArrowRight selects and focuses the button drawn to its left, and ArrowLeft does the reverse. The Preset details strip has the same behavior under inherited RTL.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: horizontal keys assume DOM order runs left to right
- confidence: sure

## Keyboard tear-out overlaps palettes even when there is an empty slot
- where: src/react/stories/tear-spot.ts:43 (openSpotFor)
- scenario: In Tear Out with body-sized palettes, tear off two tabs and drag the 280×450 palettes to about (290, 30) and (575, 30) in the 900×480 studio. Keyboard-tear the last tab. The leftmost 290 pixels are free, but the search starts at x=40 and never tries x=0. The second pass accepts a position overlapping the first palette's body even though the new palette could have opened clear of both.
- evidence: read
- severity: low
- size: function
- cause: search excludes positions before its preferred margin
- confidence: sure

## Files read

src/react/stories/presetCode.tsx
src/react/stories/rect-vars.ts
src/react/stories/share-label.ts
src/react/stories/tab-keys.ts
src/react/stories/tab-stops.ts
src/react/stories/tear-spot.ts
src/react/stories/usePageSwitch.ts

<!-- done: 3 findings, files read: 7 -->

