## The Chrome JSX listing changes which tab opens when the active tab closes
- where: src/react/stories/presetCode.tsx:172 (presetJsx)
- scenario: Open the JSX tab for Chrome with 150 tabs. The listing keeps tabs 1–7 and 150. It shows the active tab and the original previous-tab fallback setting, but elides tab 149. Closing tab 150 in the resulting JSX selects tab 7, whereas the demonstrated fallback selects tab 149. Retaining the active tab's fallback neighbor would preserve the behavior this preset is meant to demonstrate.
- evidence: read
- severity: low
- size: function
- cause: abbreviation retains the active tab without its fallback neighbor
- confidence: sure

## Preset detail tabs capture modified navigation keys
- where: src/react/stories/presetCode.tsx:314 (PresetCode)
- scenario: Focus the Data tab and press Ctrl+Home to go to the start of the page. The tab handler cancels the browser action and selects and focuses Properties. Modified keys should remain available to the browser, as they are in the TabStack tablist.
- evidence: read
- severity: low
- size: line
- cause: missing modifier guard
- confidence: sure

## Keyboard tear-out skips usable space along the studio edges
- where: src/react/stories/tear-spot.ts:41 (openSpotFor)
- scenario: In Tear Out's body-size mode, drop the first 280 px wide palette at about x=290, then use Shift+Enter on another tab. A second palette fits at x=0, clear of the first and the stack at the right, but the search starts at x=40. Every sampled position intersects either the first palette or the stack, so the second pass can place the new palette over the first even though a fully clear spot exists.
- evidence: read
- severity: medium
- size: function
- cause: the margin and fixed stride exclude valid edge positions
- confidence: likely

## Horizontal tab arrows move opposite the visible direction in RTL
- where: src/react/stories/tab-keys.ts:14 (moveTab)
- scenario: Open the horizontal TabStack tab strip in an RTL document. Its flex row draws the tabs from right to left, while ArrowRight advances in DOM order, selecting the tab to the left. ArrowLeft moves to the right. PresetCode's separate handler has the same mapping. Horizontal arrows should follow the visible direction, as the Tear Out tab strip does.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: fixed left and right key mapping
- confidence: sure

## Files read

src/react/stories/presetCode.tsx
src/react/stories/rect-vars.ts
src/react/stories/share-label.ts
src/react/stories/tab-keys.ts
src/react/stories/tab-stops.ts
src/react/stories/tear-spot.ts
src/react/stories/usePageSwitch.ts

<!-- done: 4 findings, files read: 7 -->
