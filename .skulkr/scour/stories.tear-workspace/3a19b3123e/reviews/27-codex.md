## Arrow keys move focus in the wrong visual direction in the RTL tab strip
- where: src/react/stories/TearOut.stories.tsx:267 (onTabKeyDown)
- scenario: Use the RTL strip exercised by e2e/tear-out.spec.ts and select Channels, the middle tab. ArrowRight selects Paths on the left, even though Layers is the tab to the right. Pointer insertion already reads the strip's direction.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: arrow offsets assume LTR
- confidence: sure

## Keyboard tear can move a tab into an invisible palette during a drop preview
- where: src/react/stories/TearOut.stories.tsx:276 (onTabKeyDown)
- scenario: With the Body setting, float Layers and hold its chip over the stack until the incoming preview replaces the body. Focus a remaining tab with the keyboard and press Shift+Enter while the preview is up. The preview placement map has no rect for that tab, so floatNode moves it without a size. The floating strategy withholds the unsized palette, leaving the tab missing from the strip with no Dock button. The shortcut needs the actual stack body dimensions.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: size lookup uses transient preview placements
- confidence: likely

## Bounce's gate countdown jumps when the system clock changes
- where: src/react/stories/Throttling.stories.tsx:147 (updateCountdown)
- scenario: Start a Bounce with dwell enabled and adjust the system clock while the panel is withheld. A forward adjustment can show 0 ms before the gate opens, and a backward adjustment can show a large remaining delay even though the node is about to publish. The publisher calculates eligibleAt from the monotonic systemClock, so the countdown should subtract time from that same clock.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: mixes wall-clock and monotonic timestamps
- confidence: sure

## Dragging the last focused tab out leaves keyboard focus on the document
- where: src/react/stories/TearOut.stories.tsx:264 (PanelStackTabs layout effect)
- scenario: Float two tabs, focus the last docked tab, and drag it onto the canvas. The focused button unmounts. The fallback searches the now-empty strip, and Palette only focuses Dock when the keyboard shortcut recorded a focus request. Focus should land on the new palette's Dock button when the strip has no surviving tab.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: pointer focus fallback only searches surviving tabs
- confidence: sure

## Send to main drops keyboard focus when the move completes
- where: src/react/stories/Workspace.stories.tsx:168 (FocusedRoot)
- scenario: Focus a Sidebar panel, tab to Send to main, and press Enter. The panel moves and stays focused in the store, but the button immediately becomes disabled. The browser drops DOM focus and the focus provider does not present the moved panel because the store's focused ID stayed the same and the button had the caret. Arrow navigation cannot continue from the moved panel.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: disables the focused button without transferring DOM focus
- confidence: likely

## Files read

src/react/stories/TearOut.stories.tsx
src/react/stories/Throttling.stories.tsx
src/react/stories/Workspace.stories.tsx
src/react/stories/board-art.ts
src/react/stories/nearestDropRect.ts

<!-- done: 5 findings, files read: 5 -->
