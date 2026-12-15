## Main keeps adding panels after its configured capacity is reached
- where: src/react/stories/Playground.stories.tsx:205 (addPanel)
- scenario: Set Main's maxItems to 2 with both seed panels still present, then click “+ Panel → Main” several times. Each click creates a visible store node that the grid withholds, so nothing appears in the canvas. Closing either displayed panel then reveals a queued panel. The story disables Sidebar's add button at its configured capacity, while Main's add button silently queues panels past its cap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: add capacity guard only checks Sidebar
- confidence: sure

## The paged-grid demo cannot reach the rightmost column from the inbox on a narrow touch screen
- where: src/react/stories/PagedGrid.stories.tsx:102 (CellDrop)
- scenario: On a 360 CSS-pixel phone, switch to page 2 and try to drag new-1 from the inbox to the empty top-right cell. The shared pages-row is 760 px wide. The inbox ends at roughly x=202 and the rightmost board track starts past x=580, so no horizontal scroll position puts a drag origin and that cell in the viewport together. The drag handle disables touch scrolling and the story supplies no edge-scroll surface. The user can reach the cell by scrolling with no drag active, but cannot perform the advertised inbox-to-cell drop there.
- evidence: read
- severity: medium
- fix: src/react/stories/pages.css
- size: design
- cause: fixed-width side-by-side demo without drag scrolling
- confidence: sure

## The desktop page shortcut captures keys outside its own story
- where: src/react/stories/Pages.stories.tsx:52 (PageBar)
- scenario: Open Desktops in Ladle, focus a sidebar story link, and press Page Down to scroll the story list. The window listener sees the link is outside select/input/textarea, prevents its normal scroll, cancels any current drag and advances the desktop even though focus is in Ladle's navigation. Flowed installs the same listener. The shortcut should belong to the demo containing the interaction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unscoped window keyboard listener
- confidence: sure

## Column count control allows more gaps than the viewport can fit
- where: src/react/stories/Pack.stories.tsx:250 (PackedBoxes.argTypes)
- scenario: Choose Column, count sizing, width 160, gap 8 and column size 30. The controls allow that combination, but 29 gaps alone need 232 px. The packer clamps the column width to zero, so the demo cannot show the configured count of usable columns across its outline. The count control should bound the count by the current width and gap or show that the combination cannot fit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: count range independent of the available width and gap
- confidence: sure

## Main's fixed minimum pushes Dock out of a short Playground canvas
- where: src/react/stories/Playground.stories.tsx:74 (makeStore)
- scenario: Open Playground in a short browser window or split view so that the canvas is 280 px high. The inner vertical strip must give Main at least 300 px, and Dock begins after that plus the 6 px gutter. The root clips the result, making Dock and its gutter unreachable while the toolbar still allows adding tools there. The minimum intended to keep Main's controls usable needs a canvas that can accommodate both zones.
- evidence: read
- severity: medium
- fix: src/react/stories/playground.css
- size: design
- cause: hard pane floor inside a flex canvas with clipping
- confidence: sure

## Files read

src/react/stories/Pack.stories.tsx
src/react/stories/PageDots.tsx
src/react/stories/PagedGrid.stories.tsx
src/react/stories/Pages.stories.tsx
src/react/stories/ParallelZonesDnd.stories.tsx
src/react/stories/Playground.stories.tsx
src/react/stories/PresetInfo.tsx
src/react/stories/PresetPicker.tsx
src/react/stories/PresetStyle.tsx
src/react/stories/RecursiveSplit.stories.tsx

<!-- done: 5 findings, files read: 10 -->
