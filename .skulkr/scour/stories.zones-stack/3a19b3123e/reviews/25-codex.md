## The Pages desktops demo puts inbox and desktop side by side on phones
- where: src/react/stories/Pages.stories.tsx:194 (Desktops)
- scenario: Open the story at a 360px viewport and drag Photos from the inbox toward the desktop. The 760px row puts most of the desktop and its page controls off screen. The drag grip claims touch movement, so a horizontal swipe on it moves the pane instead of scrolling to the off-screen destination. The story should keep the inbox and desktop reachable in one view.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: function
- cause: fixed-width desktop row with no narrow layout
- confidence: sure

## Flowed tiles clip the right-hand columns on phones
- where: src/react/stories/Pages.stories.tsx:304 (Flowed)
- scenario: Open Flowed at 360px. The 440px frame still gives the pager room to place four 96px tiles per row. The fourth tile starts at x=312 relative to the frame and ends at x=408, so a user must pan horizontally to see the whole tile and reach all drop positions. The frame should follow the space available so the pager can wrap the tiles itself.
- evidence: read
- severity: low
- fix: src/react/stories/pages.css
- size: line
- cause: fixed-width tile frame
- confidence: sure

## Dropping an inbox window on a desktop's page button sends it to the current desktop
- where: src/react/stories/Pages.stories.tsx:202 (Desktops)
- scenario: With page 1 current, drag Photos over the middle of the page 2 button and release. The button lies inside the desktop drop target, which receives the default insert. The assigned page strategy lands Photos on page 1. The same gesture on a page button in Flowed is rejected, and a desktop button should likewise stay out of the drop surface unless it actually handles drops for its page.
- evidence: read
- severity: low
- fix:
- size: function
- cause: desktop drop target includes the page switcher
- confidence: sure

## Desktop window title bars start drags that cannot reposition the window
- where: src/react/stories/Pages.stories.tsx:171 (Desktops)
- scenario: Grab Mail by its title bar and drop it over a clear spot on the same desktop. The grab cursor and drag source respond, but the normal container drop only changes membership or order. Mail keeps its seeded x and y and stays where it was. The title bar should let users reposition a desktop window or clearly expose only its transfer action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: transfer grip serves as the title bar without a desktop move affordance
- confidence: sure

## Playground drag grips consume touch swipes on scrollable panes
- where: src/react/stories/Playground.stories.tsx:181 (PlaygroundPanel)
- scenario: On a phone, add enough Dock tools to overflow the row. Swiping horizontally on a tool starts a pane drag because its DragHandle claims touches across the entire pane. Users must hit an uncovered gap or control to scroll to the off-screen tools. The pane surface should support scrolling while keeping a way to drag a tool.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full-pane grip disables native touch scrolling
- confidence: sure

## The generated Playground snapshot has no accessible name
- where: src/react/stories/Playground.stories.tsx:347 (Playground)
- scenario: Activate Snapshot and navigate to the resulting textarea with a screen reader. It is exposed as an unnamed read-only edit field. A label should identify it as the serialized store snapshot so a user can find and copy it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: snapshot textarea lacks a label
- confidence: sure

## Files read

src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 6 findings, files read: 7 -->
