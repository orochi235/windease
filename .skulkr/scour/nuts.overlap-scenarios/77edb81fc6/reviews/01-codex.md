## Closing Chrome's active tab jumps from tab 150 to tab 1
- where: src/nuts/overlap-scenarios/presets/chrome.ts:26 (CHROME_150_TABS)
- scenario: Close the initially active tab 150. The store leaves its ID in config because the preset omits the stack's fallback policy. The stack resolves that stale ID to tab 1, while the preset promises the neighboring tab 149.
- evidence: read
- severity: medium
- fix: src/layout/stack.exotic.test.ts, e2e/exotic-desktop.spec.ts
- size: line
- cause: missing neighbor fallback configuration
- confidence: sure

## Amiga's screen-depth glyph cannot change screen order
- where: src/nuts/overlap-scenarios/presets/amiga.ts:13 (AMIGA_CSS)
- scenario: Click the right-side depth glyph on the front NComm screen. The glyph is CSS-generated text over the title-bar drag region, and the desktop supplies no depth control there. NComm stays in front instead of going behind the other screens as described.
- evidence: read
- severity: medium
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: visual control has no action
- confidence: sure

## FancyZones declares snap options that fill mode never reads
- where: src/nuts/overlap-scenarios/presets/fancyzones.ts:42 (FANCYZONES)
- scenario: Drag VS Code over the bottom half of the right pane, well away from its top-right corner, or release just outside the pane within 24px. Fill mode uses pane containment regardless of the declared top-corner restriction and snap threshold. The preset config should express the fill behavior it actually exercises.
- evidence: read
- severity: low
- size: line
- cause: corner-snap settings supplied to fill mode
- confidence: sure

## Chrome's active tab starts outside the visible tab strip
- where: src/nuts/overlap-scenarios/presets/chrome.ts:19 (CHROME_150_TABS)
- scenario: Open the 1024px-wide preset with tab 150 active. The shared 28px tab minimum remains in force, so 150 tabs occupy at least 4200px. The story does not scroll the selected tab into view on mount. Tab 150's page opens while its selected tab and close button are offscreen, despite the preset describing tabs shrinking to fit.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: overflowing strip starts at its first tab regardless of selection
- confidence: sure

## Win31's open windows cover minimized icons and their restore controls
- where: src/nuts/overlap-scenarios/presets/win31.ts:92 (WIN31_ICONS)
- scenario: Open the preset and try to restore Character Map (win31-app-10). Its second-row icon occupies x152–224 and y364–420, entirely under both initial open windows. Its restore affordance shares the icon layer and is covered too. Users have to move windows before they can click that icon.
- evidence: read
- severity: medium
- size: line
- cause: starting window positions overlap the icon shelf
- confidence: sure

## Win31's documented double-click can restore two applications
- where: src/nuts/overlap-scenarios/presets/win31.ts:65 (WIN31_ICONS)
- scenario: Double-click the exposed right side of Paintbrush (win31-app-7). The first click restores Paintbrush immediately and the shelf moves Terminal (win31-app-8) into the same slot. Once layout has updated, the second click can restore Terminal as well. The described double-click should restore only the icon originally selected.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticDesktop.stories.tsx, src/react/affordances.tsx
- size: function
- cause: immediate single-click restore repacks the shelf between clicks
- confidence: likely

## The Win31 icon shelf ignores its four-pixel inset
- where: src/nuts/overlap-scenarios/presets/win31.ts:76 (WIN31_ICONS)
- scenario: Open the preset. The configured four-pixel gap separates icons, but the first icon touches the left and bottom edges because shelf layout starts at zero and never consumes the configured padding.
- evidence: read
- severity: low
- size: line
- cause: grid-style padding supplied to shelf layout
- confidence: sure

## Mac OS 9's title-bar double-click never toggles WindowShade
- where: src/nuts/overlap-scenarios/presets/macos9.ts:44 (MACOS9_WINDOWSHADE)
- scenario: Double-click the Finder title away from its collapse box. The bar handles movement and the separate collapse affordance toggles shading. No double-click handler toggles the window, so Finder retains its height despite the documented gesture.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticDesktop.stories.tsx
- size: function
- cause: missing title-bar double-click binding
- confidence: sure

## Mac OS 9 windows resize from all edges
- where: src/nuts/overlap-scenarios/presets/macos9.ts:61 (MACOS9_WINDOWSHADE)
- scenario: Drag Finder's left edge. The enabled desktop resize affordance changes Finder's x and width, although the preset describes resizing only through the bottom-right grow box. Setting edgeSize to four leaves all eight resize affordances active.
- evidence: read
- severity: low
- fix: src/layout/desktop/resize.ts, src/layout/desktop/config.ts, src/layout/desktop/strategy.ts
- size: design
- cause: hit-area thickness used in place of a resize-edge restriction
- confidence: sure

## Mac OS 9's floating Application Switcher can fall behind an ordinary window
- where: src/nuts/overlap-scenarios/presets/macos9.ts:81 (MACOS9_WINDOWSHADE)
- scenario: Click Finder to raise it, then drag it to cover the Application Switcher at (420, 440). Finder now paints above the switcher because both use the ordinary desktop layer. The described floating palette should remain over ordinary windows.
- evidence: read
- severity: low
- size: line
- cause: missing top-layer placement on the palette
- confidence: sure

## Dropping a Photoshop panel into a group leaves it hidden behind the old active tab
- where: src/nuts/overlap-scenarios/presets/photoshop.ts:28 (PS_GROUP)
- scenario: Tear Layers out of its group and drop it into the Properties group. The destination keeps ps-properties active because PS_GROUP lacks the stack's show-on-drop setting, so the tab just dragged into the group becomes unplaced until clicked.
- evidence: read
- severity: medium
- fix: src/layout/stack.exotic.test.ts
- size: line
- cause: missing show-on-drop policy on the tab groups
- confidence: sure

## Files read

src/nuts/overlap-scenarios/helpers.ts
src/nuts/overlap-scenarios/index.ts
src/nuts/overlap-scenarios/pathological.ts
src/nuts/overlap-scenarios/presets/amiga.ts
src/nuts/overlap-scenarios/presets/chrome.ts
src/nuts/overlap-scenarios/presets/fancyzones.ts
src/nuts/overlap-scenarios/presets/figma.ts
src/nuts/overlap-scenarios/presets/gimp.ts
src/nuts/overlap-scenarios/presets/index.ts
src/nuts/overlap-scenarios/presets/macos-unplugged.ts
src/nuts/overlap-scenarios/presets/macos9.ts
src/nuts/overlap-scenarios/presets/photoshop.ts
src/nuts/overlap-scenarios/presets/twm.ts
src/nuts/overlap-scenarios/presets/win31.ts
src/nuts/overlap-scenarios/presets/xp-cascade.ts
src/nuts/overlap-scenarios/strategies.ts

<!-- done: 11 findings, files read: 16 -->
