## The overlay story gives the wrong reason its labels do not block gutter drags
- where: src/react/stories/AffordanceTuning.stories.tsx:212 (LayoutOverlay)
- scenario: A caller follows the story's example and replaces the dimension tags with positioned labels that overlap a gutter, keeping the overlay's render order. The labels can intercept pointer presses because the overlay is painted after the affordance layer. The example's own labels let presses through only because their CSS sets `pointer-events: none`. The instructions should identify the CSS that makes the example work.
- evidence: read
- severity: low
- fix:
- size: line
- cause: paint order mistaken for pointer transparency
- confidence: sure

## Close and move are enabled without a selected pane
- where: src/react/stories/Announcements.stories.tsx:77 (Controls)
- scenario: Open Live Region and tab to “close focused” or “move to the other dock” before selecting a pane. Both buttons are enabled but activation does nothing because `store.focusedId` is null. The same dead controls remain after the last pane closes. They should be disabled when there is no selected pane, as the reorder button already is.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing disabled state on focus-dependent actions
- confidence: sure

## The announcement instructions confuse selection with keyboard focus
- where: src/react/stories/Announcements.stories.tsx:144 (LiveRegion)
- scenario: Select Console, tab to “move to the other dock,” and activate it with the keyboard. Console remains the store's selected pane, but keyboard focus stays on the toolbar button, which is outside `FocusProvider`. The instructions say focus stays on the pane, so someone trying to resume arrow navigation from there is still on the toolbar.
- evidence: read
- severity: low
- fix:
- size: line
- cause: store selection described as DOM focus
- confidence: sure

## Releasing an already content-sized palette writes a new placement
- where: src/react/stories/ContentSizing.stories.tsx:78 (ContentSizedDock)
- scenario: Open the story and click “release Palette 1 back to its contents” without dragging a gutter, or click the button twice after a drag. The pane already uses its measured height, but each click writes a fresh `size` object containing `h: undefined`. The store compares placement values by identity, so it emits a placement change and invalidates layout even though there is no fixed height to clear. Release should be unavailable or return without writing when no fixed height is present.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional placement patch on release
- confidence: sure

## The card count controls stay enabled at their limits
- where: src/react/stories/Channels.stories.tsx:77 (RecedingRow)
- scenario: Add cards until the readout says “9 cards,” then activate “add card” again. The button remains enabled and the state updater returns 9, so the action silently does nothing. “Remove card” behaves the same way at two cards. The controls should indicate when their actions are unavailable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: count limits applied only in click handlers
- confidence: sure

## Files read

src/react/stories/AcceptPolicy.stories.tsx
src/react/stories/AffordanceTuning.stories.tsx
src/react/stories/Announcements.stories.tsx
src/react/stories/CanvasHost.stories.tsx
src/react/stories/Channels.stories.tsx
src/react/stories/CollapsePolicy.stories.tsx
src/react/stories/ContentSizing.stories.tsx
src/react/stories/Controlled.stories.tsx

<!-- done: 5 findings, files read: 8 -->
