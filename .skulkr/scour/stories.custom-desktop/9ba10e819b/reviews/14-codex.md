## A custom seam can close a pane after another touch moves it off its floor
- where: src/react/stories/CustomSeam.stories.tsx:112 (GripSeam)
- scenario: With two fingers, push the Files–Editor grip right until Editor arms. Keep that finger still and drag the Editor–Terminal grip right to give Editor width again. Lift the first finger at the same position. The zero-delta release sample skips the arming calculation, so the saved target is committed even though Editor is now above its floor. Release should leave Editor open.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: armed target survives changes to its live seam geometry
- confidence: sure

## Lane-switch buttons omit the card they act on
- where: src/react/stories/CustomStrategy.stories.tsx:165 (PlacementKeys)
- scenario: Navigate the initial board by buttons or open a screen reader's buttons list. Payroll and Taxes both offer a button named “← now”, with no card name associated with either button. Each switch should identify the card it moves.
- evidence: read
- severity: low
- fix:
- size: line
- cause: accessible name contains only the destination lane
- confidence: sure

## The split preview description says “none” leaves drawing to the story even for insert previews
- where: src/react/stories/DeclarativeDrop.stories.tsx:302 (DropIntent)
- scenario: Select “none”, then drag Charlie over the left seam of Alpha and hold. The shelf still moves Alpha to open an insertion gap because the mode suppresses only split previews. The instructions should qualify which preview the controls change.
- evidence: read
- severity: low
- fix:
- size: line
- cause: prose describes split-only control as a general preview setting
- confidence: sure

## Keyboard focus scrolls the Behavior desktop in clip mode
- where: src/react/stories/Desktop.stories.tsx:348 (BehaviorZone)
- scenario: Set overflow to clip, leave clamp at none, turn wrap off, and add enough windows for a title bar to cascade below the desktop. Tab to that window's minimize control. The control is still a tab stop, and the clip scroller uses overflow:hidden, which permits focus-driven scrolling. The viewport moves into the region the story promises to clip. Clipped controls should stay out of the tab sequence until reachable.
- evidence: read
- severity: medium
- fix: src/react/stories/desktop.css
- size: function
- cause: focusable offscreen affordances inside a programmatically scrollable clip
- confidence: sure

## Desktop minimize and restore buttons omit the window they act on
- where: src/react/stories/Desktop.stories.tsx:139 (DesktopWindow)
- scenario: Open Shade and list the buttons with a screen reader. The three window buttons all announce “Minimize”. After shading two windows their buttons both announce “Restore”. The button names should identify the affected window, as the icon restore controls already do.
- evidence: read
- severity: low
- fix:
- size: line
- cause: action label omits window title
- confidence: sure

## The next added window restarts the cascade after a raise
- where: src/react/stories/Desktop.stories.tsx:341 (BehaviorZone)
- scenario: In Behavior, add two windows and click the exposed left part of new-1 to raise it. Then add a third. The host preserves the first two windows' positions by writing explicit x/y during the raise. The story registers new-3 without a position, so the strategy counts neither of the earlier windows in the cascade and puts new-3 directly over new-1 at (0, 0). It should use the third slot at (80, 80), which fits without wrapping.
- evidence: read
- severity: medium
- fix: src/layout/desktop/place.ts, src/container-host/strategy-calls.ts
- size: design
- cause: implicit cascade slots disappear when a raise persists their coordinates
- confidence: sure

## Files read

src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx
<!-- done: 6 findings, files read: 5 -->
