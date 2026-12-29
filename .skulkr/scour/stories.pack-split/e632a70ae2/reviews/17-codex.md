## Preset detail tabs swallow modified navigation keys
- where: src/react/stories/presetCode.tsx:314 (PresetCode)
- scenario: With a preset detail tab focused, press Ctrl+Home or Ctrl+End to reach the start or end of the story. The tab handler prevents the browser action and selects another detail tab. Modified navigation should pass through, as it does in the stack story's tab handler.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: key handler ignores modifiers
- confidence: sure

## Keyboard tear-out misses clear positions along the studio edges
- where: src/react/stories/tear-spot.ts:43 (openSpotFor)
- scenario: In the default body-size Tear Out story, float one 280 × 450 pane and drag it to x=300, then use Shift+Enter on another tab. The remaining stack begins at x=620. The search tries x=40 then increments by 20, so it misses x=0 through x=20, where the new pane would clear both the existing pane and the stack. Its controls-only pass can instead put the new pane at x=40, overlapping the first by 20 pixels.
- evidence: read
- severity: low
- fix: src/react/stories/tear-spot.ts
- size: function
- cause: candidate grid excludes positions before the margin and between samples
- confidence: sure

## Horizontal tab arrows move in the wrong direction in RTL
- where: src/react/stories/tab-keys.ts:14 (moveTab), src/react/stories/presetCode.tsx:317 (PresetCode)
- scenario: Set an ancestor of the stack story's horizontal strip or the preset details to `dir="rtl"`. The flex row puts the next DOM tab to the left. From a middle tab, ArrowRight selects and focuses the tab on the left instead of the one on the right. Stack strips with absolutely positioned title bars still need to follow those bars' actual visual order.
- evidence: read
- severity: low
- fix: src/react/stories/TabStack.stories.tsx
- size: function
- cause: horizontal arrows assume increasing DOM order goes right
- confidence: sure

## Files read

src/react/stories/presetCode.tsx
src/react/stories/rect-vars.ts
src/react/stories/share-label.ts
src/react/stories/tab-keys.ts
src/react/stories/tab-stops.ts
src/react/stories/tear-spot.ts
src/react/stories/usePageSwitch.ts

<!-- done: 3 findings, files read: 7 -->
