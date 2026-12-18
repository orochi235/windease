## Arrow keys navigate in the wrong visual direction in RTL
- where: src/react/stories/TearOut.stories.tsx:289 (PanelStackTabs.onTabKeyDown)
- scenario: Set dir="rtl" on the stack as the RTL docking test does, select Channels, and press ArrowRight. Focus moves to Paths on the left instead of Layers on the right. Pointer insertion already accounts for this tablist's direction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: key navigation assumes LTR
- confidence: sure

## Keyboard tear can make a focused inactive tab disappear
- where: src/react/stories/TearOut.stories.tsx:276 (PanelStackTabs.onTabKeyDown)
- scenario: In body mode, focus Channels while Layers is selected. The repository's keyboard test already uses programmatic focus on an inactive tab. Press Shift+Enter while Channels is focused. The layout has a rect only for Layers, so the handler passes no size for Channels, which has no size hints. Channels moves to the studio, but the floating strategy withholds it for lack of usable size, leaving no palette or Dock button. A pointer tear of the same inactive tab uses the currently placed body's size.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: keyboard tear omits the active-body fallback
- confidence: sure

## Repeated keyboard tears leave Dock controls under newer palettes
- where: src/react/stories/TearOut.stories.tsx:280 (PanelStackTabs.onTabKeyDown)
- scenario: In fixed mode, tear Layers with Shift+Enter, focus Channels in the stack, and tear it too. Both 240×200 palettes originate at (40, 40), with Channels painted over Layers. Sequential keyboard focus can still reach Dock Layers underneath, where the button and focus indicator are fully covered. A keyboard user should be able to see which Dock button has focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: identical positions for successive keyboard tears
- confidence: sure

## Bounce's dwell countdown uses a different clock from the publisher
- where: src/react/stories/Throttling.stories.tsx:147 (BounceDemo.updateCountdown)
- scenario: Adjust the system clock during a Bounce with dwell enabled, for example through a clock synchronization correction. The banner subtracts Date.now() from a deadline measured with performance.timeOrigin + performance.now(). A forward correction makes the banner say 0ms while the gate is still closed, and a backward correction makes a short dwell appear much longer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: adjustable wall clock compared with monotonic deadline
- confidence: sure

## Workspace toggle names describe the opposite of their pressed states
- where: src/react/stories/Workspace.stories.tsx:124 (ResizeLock and ZoomToggle)
- scenario: Lock the sidebar or zoom main. The respective control is exposed as “Unlock sidebar size, pressed” or “Unzoom main, pressed,” even though the sidebar is locked and main is zoomed. A toggle's pressed state needs a stable action name to identify the mode that is on.
- evidence: read
- severity: low
- fix:
- size: line
- cause: changing action labels combined with aria-pressed
- confidence: sure

## Themed names with boxes or keys fall back to the generic sigil
- where: src/react/stories/board-art.ts:592 (NOUN_ART)
- scenario: Draw “Boxes In The Hall” from Divorce or “Keys, Found At Last” from Departures. The matcher includes “Bread Box” and “Radiator Key” and their plurals, but never recognizes the standalone nouns in these printed titles. Both receive the generic sigil despite having corresponding box and key motifs in the table.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing standalone noun aliases
- confidence: sure

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
src/react/stories/nearestDropRect.ts

<!-- done: 6 findings, files read: 5 -->
