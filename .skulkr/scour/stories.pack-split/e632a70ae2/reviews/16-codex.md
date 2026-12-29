## Keyboard tear-out overlaps a palette despite room along the studio edge
- where: src/react/stories/tear-spot.ts:43 (openSpotFor)
- scenario: In the default 900 × 480 Tear Out story, drag one 280 × 450 body-sized tab onto the canvas at about (300, 30), then press Shift+Enter on a remaining tab. A second body fits at (0, 30), clear of both the floating palette and the stack. The search starts at x=40, so every tested x overlaps either the palette or the stack. Its controls-only pass accepts (40, 30), covering about 20 pixels of the first palette.
- evidence: read
- severity: low
- fix: src/react/stories/tear-spot.ts
- size: function
- cause: candidate positions exclude the near edges
- confidence: sure

## Preset details intercept modified browser navigation keys
- where: src/react/stories/presetCode.tsx:314 (PresetCode)
- scenario: With the JSX tab focused, press Ctrl+Home to go to the top of the story in a browser that uses that shortcut. The key handler prevents the browser action and moves focus and selection to Properties. Modified navigation keys should pass through, as they do in the sibling tab helper.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: missing modifier check
- confidence: sure

## Files read

src/react/stories/presetCode.tsx
src/react/stories/rect-vars.ts
src/react/stories/share-label.ts
src/react/stories/tab-keys.ts
src/react/stories/tab-stops.ts
src/react/stories/tear-spot.ts
src/react/stories/usePageSwitch.ts

<!-- done: 2 findings, files read: 7 -->
