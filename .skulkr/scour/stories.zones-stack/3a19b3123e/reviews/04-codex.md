## PackedBoxes exposes column controls that discard each other's values
- where: src/react/stories/Pack.stories.tsx:135 (PackedBoxes)
- scenario: Select Column, set Cols to 3, then set Column Width to 120 or Justify to End. The controls show the selected values, but the story omits columnWidth and the strategy computes zero justification space with a fixed count. Present the column sizing choices as mutually exclusive and make justification available in the width-based mode.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent controls for mutually exclusive column sizing modes
- confidence: sure

## Pack's dashed boundary expands to contain the overflow it is meant to show
- where: src/react/stories/Pack.stories.tsx:194 (PackedBoxes)
- scenario: Select Shelf, set Height to 120, and leave Overflow Mode on Scroll. The layout still packs against a 120px viewport, but Container grows its element to the reported overflow extent. The dashed outline follows that larger element, so boxes past the configured boundary look as if they fit inside it. Pocket uses the same outlined element at line 361.
- evidence: read
- severity: low
- fix: src/react/stories/pack.css
- size: function
- cause: viewport outline attached to the scroll extent
- confidence: sure

## Story snapshots export visible canvases as roots that cannot be hidden
- where: src/react/stories/Playground.stories.tsx:50 (makeStore)
- scenario: Export a Playground snapshot, deserialize it as the story suggests, then call hideNode on root to hide the displayed workspace root. The initial root is registered without showNode, serialize preserves mounted, and the lifecycle rejects hide from mounted. Recursive Split exports the same state through its snapshot helper. Pack, Paged Grid, Pages and Parallel Zones also draw directly from mounted roots.
- evidence: read
- severity: low
- fix: src/react/stories/RecursiveSplit.stories.tsx, src/react/stories/Pack.stories.tsx, src/react/stories/PagedGrid.stories.tsx, src/react/stories/Pages.stories.tsx, src/react/stories/ParallelZonesDnd.stories.tsx
- size: line
- cause: root registration skips the show transition
- confidence: sure

## Playground's pin and close buttons expose glyphs as their accessible names
- where: src/react/stories/Playground.stories.tsx:138 (PlaygroundPanel)
- scenario: Tab to a panel's pin button using a screen reader, then press Space. Its text supplies the same pushpin name both before and after activation. The title changes between Pin and Unpin but is only a fallback name for a button with text. The adjacent close button has the same problem with the multiplication-style glyph. Give the buttons explicit action names and expose the pin state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: action labels supplied only through title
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

<!-- done: 4 findings, files read: 10 -->
