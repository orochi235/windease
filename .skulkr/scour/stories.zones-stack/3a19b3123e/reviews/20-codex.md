## Playground's Add Panel button can overfill a capped Main grid
- where: src/react/stories/Playground.stories.tsx:47 (zoneFull)
- scenario: With the two initial Main panels, leave cols at 2 and set maxRows to 1. Main has no free cell and refuses a dragged-in panel, but + Panel → Main stays enabled and registers Panel 3. The grid leaves the new panel unplaced, so it has no visible close button and appears only after space opens. Adding should observe the same grid capacity as dropping.
- evidence: read
- severity: medium
- fix: src/react/stories/Playground.stories.tsx
- size: function
- cause: add-button capacity check only reads maxItems
- confidence: sure

## Paging from a focused desktop window drops keyboard focus out of the story
- where: src/react/stories/Pages.stories.tsx:64 (PageBar)
- scenario: Focus the Mail window wrapper on desktop 1 and press Page Down twice. The first press moves to desktop 2 and removes the focused wrapper. The pager only changes page state, and FocusProvider cannot present the still-selected Mail wrapper on desktop 2. Browser focus falls back to the body, so the second Page Down never reaches the story's key listener. The first switch should leave focus on a surviving control or on the new desktop so the shortcut can be repeated.
- evidence: read
- severity: medium
- fix: src/react/stories/Pages.stories.tsx
- size: function
- cause: page shortcut changes the page without handing off focus from an outgoing pane
- confidence: sure

## Pack rotation can make the box dimensions unreadable
- where: src/react/stories/Pack.stories.tsx:223 (PackedBoxes)
- scenario: Choose Shelf, width 240, gap 8, rotation on, and no sort. The 200×150 box starts the second shelf and the 90×30 box turns into the remaining 32px, rendering at 30px wide. The standard header spends 20px on horizontal padding, so its 90×30 text is clipped by the panel. The rotation marker identifies the turn but gives no dimensions. The rotated box should still expose its dimensions to the viewer.
- evidence: read
- severity: low
- fix: src/react/stories/Pack.stories.tsx, src/react/stories/pack.css
- size: function
- cause: fixed-padding title chrome inside a narrow rotated footprint
- confidence: sure

## Narrow Main grid cells hide the panel actions
- where: src/react/stories/Playground.stories.tsx:156 (PlaygroundPanel)
- scenario: Set Main to four columns and move the vertical gutter to Main's minimum width. Main's 230px width leaves cells about 47px wide after grid padding and gaps. The title, padding, and inline pin and close buttons exceed that width, so the panel clips the actions and the user cannot click Close. The panel should keep its actions operable at sizes its own controls permit.
- evidence: read
- severity: low
- fix: src/react/stories/playground.css
- size: function
- cause: nonwrapping action strip inside clipped panel chrome
- confidence: sure

## Keyboard reparenting can move a Playground zone out of its fixed scaffold
- where: src/react/stories/Playground.stories.tsx:97 (makeStore)
- scenario: Close both Main panels so the focusable Main shell becomes a navigation leaf, focus it, and use Shift+Right toward a Sidebar widget. The move resolver can send Main itself into Sidebar because Main is movable, the Main–Dock group's dragOut permission is open, and Sidebar accepts the arrival. The key moves the entire Main controls and grid into Sidebar and leaves Dock alone in the left group. Moving Main back by the same keyboard mechanism is refused by the original parent's accept lock. The fixed layout zones should stay in their scaffold while their panels can move between zones.
- evidence: read
- severity: medium
- fix: src/react/stories/Playground.stories.tsx
- size: line
- cause: destination-only locks on fixed layout scaffolding
- confidence: likely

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
