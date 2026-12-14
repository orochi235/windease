## A lost pointer capture can still close an armed pane
- where: src/react/stories/CustomSeam.stories.tsx:126 (GripSeam)
- scenario: Arm Editor with a pointer and lose pointer capture before release → the story leaves the grip armed and its window-level pointerup listener can close Editor when the pointer is released elsewhere. If no release arrives, that grip remains busy. Losing capture should cancel the gesture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing lostpointercapture handler
- confidence: sure

## Enter can close a pane before its pointer drag is released
- where: src/react/stories/CustomSeam.stories.tsx:153 (GripSeam)
- scenario: Tab to the Files–Editor seam, start dragging it with the mouse, arm Editor, then hit Enter while still holding the button → the keyboard branch commits the pointer gesture and closes Editor before pointer release. Enter should confirm only a keyboard gesture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: release shortcut does not check the input source
- confidence: sure

## Board reordering uses a midpoint from the other lane
- where: src/react/stories/CustomStrategy.stories.tsx:179 (PlacementKeys)
- scenario: Leave Audit in Now, flip Payroll to Now, then append Invoice and Refund to the board and flip both to Later. Drag Refund to the gap immediately below Taxes, the first Later card → the vertical scan stops at Payroll's midpoint in the second Now row and inserts Refund before Payroll in child order. Refund appears above Taxes instead of below it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-axis drop resolution for two independent lanes
- confidence: sure

## The custom seam stylesheet changes both board frame widths
- where: src/react/stories/CustomStrategy.stories.tsx:169 (PlacementKeys)
- scenario: Open the custom seam story and navigate within Ladle to Placement Keys → the loaded custom-seam stylesheet sets the shared .cs-frame class to width:max-content. The board frame then sizes to intrinsic card content instead of filling its 420px grid track, changing the measured lane widths and drop region. The frame should keep its width regardless of which story was opened first.
- evidence: read
- severity: medium
- fix: src/react/stories/custom-strategy.css, src/react/stories/CustomSeam.stories.tsx, src/react/stories/custom-seam.css
- size: line
- cause: global class reused by unrelated story styles
- confidence: likely

## A Mixed Provenance drag can be undone by the next host render
- where: src/react/stories/DeclarativePlayground.stories.tsx:57 (MixedProvenance)
- scenario: Drag jsx-c into jsx-a's slot, then click + imperative panel → the Add state update re-renders the Zone and its default sibling sort restores the original JSX order. The new imperative panel should appear without undoing the previous drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag writes store order while the preset reconciles declared order
- confidence: sure

## The tab switches lack an accessible panel relationship
- where: src/react/stories/DeclarativeDrop.stories.tsx:110 (Tabs)
- scenario: Stack two panes and use a screen reader to select the second tab → it announces a selected tab, but the newly rendered pane remains an unrelated generic group with no tabpanel role or link to its controlling tab. The panel should be identifiable and named by the selected tab.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab roles without associated tabpanels
- confidence: sure

## Clicking a desktop disk changes the shelf order
- where: src/react/stories/Desktop.stories.tsx:264 (useBehaviorStore)
- scenario: Open Behavior and click Disk → the desktop-wide click-raise moves Disk to the end of childOrder. The shelf receives Trash before Disk on the next layout, so the icons trade places even though Disk has no window to raise. Clicking a static icon should leave the shelf's order alone.
- evidence: read
- severity: low
- fix: src/react/Container.tsx
- size: function
- cause: window raise policy also runs on shelf icons
- confidence: sure

## Changing the raise policy resets the window counters
- where: src/react/stories/Desktop.stories.tsx:457 (RaiseDesktop)
- scenario: Press a window's counter button, then switch the RaisePolicy control from click to focus → a new store resets the stack order, and inserting FocusProvider remounts the desktop subtree so every counter returns to zero. Switching policy should let the reader compare the two behaviors with the same windows and counters.
- evidence: read
- severity: low
- fix:
- size: function
- cause: policy changes recreate the store and wrapper tree
- confidence: sure


## Files read
src/react/stories/CustomSeam.stories.tsx
src/react/stories/CustomStrategy.stories.tsx
src/react/stories/DeclarativeDrop.stories.tsx
src/react/stories/DeclarativePlayground.stories.tsx
src/react/stories/Desktop.stories.tsx

<!-- done: 8 findings, files read: 5 -->
