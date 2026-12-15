## The painted stoplights do not line up with the desktop controls
- where: src/react/stories/DesktopControls.stories.tsx:119 (chrome)
- scenario: With the default three controls, click the center of the green light on Notes. The chrome lays out three 26px cells from the start inset, but the strategy packs three 20px hit boxes there because the 6px north resize edge takes part of the 26px title band. The green light's center is beyond the zoom box and lands on the title drag region. The displayed lights should identify the actual clickable boxes.
- evidence: read
- severity: medium
- fix: src/react/stories/desktop-controls.css
- size: function
- cause: independently computed control geometry
- confidence: sure

## The visible workbench hints omit the edges that reorder a pane
- where: src/react/stories/DropOnEdge.stories.tsx:103 (SplitOnDrop)
- scenario: After splitting the three opening panes into a column of two and one outside pane, drag the outside pane to the top or bottom of one of the column's children. That is the column's supported insertion gesture, but both child panes tell the user only to drop at their left or right edges. The pane-local instruction should distinguish the two valid edge operations so the user can choose between inserting and splitting.
- evidence: read
- severity: low
- size: line
- cause: pane instructions only describe splitting
- confidence: sure

## Reopening a hidden window can leave it completely covered
- where: src/react/stories/DesktopControls.stories.tsx:228 (reopen)
- scenario: Close Notes in Hide mode, zoom Mail to fill the desktop, then click Reopen Notes. The hide path only calls showNode, preserving Notes' position below Mail in childOrder. The Reopen button disappears even though the whole restored window is hidden behind Mail. Bring the restored window to the front when reopening it.
- evidence: read
- severity: medium
- size: line
- cause: hide-mode reopen preserves the previous stacking rank
- confidence: sure

## Reopening with Close disabled drops keyboard focus
- where: src/react/stories/DesktopControls.stories.tsx:228 (reopen)
- scenario: Hide or unregister Notes, turn off the Close control in Ladle, then press Enter on Reopen Notes. The focused Reopen button is removed, and the args.close guard skips scheduling any focus handoff. Focus falls back to the document instead of an available control or the reopened window.
- evidence: read
- severity: low
- size: function
- cause: focus restoration requires a close affordance
- confidence: sure

## Attached aura tabs stretch across the unit when another aura is dragged
- where: src/react/stories/ExoticBoard.stories.tsx:1197 (DuelBoard)
- scenario: Attach an untapped aura, draw and fund another aura, then start dragging it. AuraSlot swaps the fixed 20×26 tabs for a full-card Container on the eligible host. The attachment handler cleared each tab's aspect, so the live horizontal strip stretches those tabs across its full cross extent despite crossAlign being end. Existing attachments should stay at the bottom at tab size while the whole unit becomes a drop target.
- evidence: read
- severity: medium
- size: line
- cause: live strip lacks the shape hint needed for end alignment
- confidence: sure

## Dismissing the card lightbox can lose focus on its opener
- where: src/react/stories/ExoticBoard.stories.tsx:1101 (Lightbox)
- scenario: Focus an Inspect button or aura tab, press Enter, then press Escape. The cancel handler prevents native close and clears zoomed, which removes the focused dialog and scrim from the document before the passive cleanup calls close(). The browser's normal focus restoration cannot be relied on after removal, and the story never focuses the opener. Escape and scrim dismissal should return keyboard focus to the originating control.
- evidence: read
- severity: low
- size: function
- cause: dialog removed before native close
- confidence: likely

## Files read

src/react/stories/DesktopControls.stories.tsx
src/react/stories/DropOnEdge.stories.tsx
src/react/stories/ExoticBoard.stories.tsx
<!-- done: 6 findings, files read: 3 -->
