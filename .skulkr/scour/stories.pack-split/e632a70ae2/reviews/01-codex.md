## The JSX listing passes plain strings to branded NodeId props
- where: src/react/stories/presetCode.tsx:71 (presetJsx)
- scenario: Copy a displayed snippet such as the first Strip preset into TSX. Its quoted Zone and Panel IDs fail the NodeId prop type check. The matching element builder brands the IDs with asNodeId, so the listing should emit that conversion too.
- evidence: read
- severity: medium
- size: function
- cause: listing serializes props before ID conversion
- confidence: sure

## The JSX builder drops preset pinning and group cleanup policies
- where: src/react/stories/presetCode.tsx:20 (nodeProps)
- scenario: Rebuild the GoldenLayout preset through presetElement or its JSX listing. Stack nodes declared with allowsPinning: false and autoPrune: true accept pins and stay behind when emptied, unlike the same nodes built by presetToStore. Nested preset containers with autoUnsplit similarly lose single-child cleanup.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/useNodeBinding.ts
- size: design
- cause: preset container policies have no mapping to declarative bindings
- confidence: sure

## Elided arrays in source listings contain an extra empty slot
- where: src/react/stories/presetCode.tsx:129 (literal)
- scenario: Copy the Data listing from a packing preset with more than eight items. The omission marker is emitted between two commas, so evaluating the array creates a hole between the seventh item and the last. Feeding that data into presetTree can fail when iterating the undefined child. The marker should be a comment between actual elements.
- evidence: read
- severity: medium
- size: function
- cause: omission comment is joined as an array element
- confidence: sure

## Multiline preset strings produce invalid JavaScript literals
- where: src/react/stories/presetCode.tsx:116 (literal)
- scenario: Give a preset node a title containing a newline, such as two lines of card text. The JSX, Mechanics or Data listing puts the literal line break inside single quotes and cannot be parsed. The rendered element receives the intended string.
- evidence: read
- severity: medium
- size: line
- cause: string escaping covers only backslash and quote
- confidence: sure

## JSX attributes containing quote or entity text fail to round-trip
- where: src/react/stories/presetCode.tsx:71 (presetJsx)
- scenario: Give a preset a custom kind containing a double quote, or the literal text `&amp;`. The printed JSX breaks at the quote or decodes the entity text. presetElement receives the original kind in both cases, and the listing should reproduce it.
- evidence: read
- severity: low
- size: line
- cause: raw interpolation into quoted JSX attributes
- confidence: sure

## Preset detail tabs do not support arrow-key navigation
- where: src/react/stories/presetCode.tsx:165 (PresetCode)
- scenario: Focus the selected Properties tab and press Right Arrow. Focus and selection stay on Properties. All four buttons are separate Tab stops, although the tablist pattern expects arrow keys within the group and a single Tab stop into it.
- evidence: read
- severity: low
- size: function
- cause: tab semantics implemented with click handlers alone
- confidence: sure

## Ordinary nonland cards leak into sets reserved for themes
- where: src/react/stories/board-cards.ts:897 (OPEN_EXPANSIONS)
- scenario: Generate the default 320-card pool. Rounded land and theme quotas leave 13 ordinary nonland slots. Every expansion belongs to a theme, so those cards use the same fallback as lands and can wear any theme's set mark. The stated land exception should leave ordinary nonland cards out of the themed sets.
- evidence: read
- severity: low
- size: design
- cause: fallback expansion bank is shared by lands and ordinary nonlands
- confidence: sure

## Themed auras lack the type and rules cues needed to play them
- where: src/react/stories/board-cards.ts:998 (cardPool)
- scenario: Draw a themed card assigned kind aura. The face uses a theme-only type and unrelated rules text, such as a dating Profile with no attachment cue. The board still treats it as an aura that must be attached to a unit. Unthemed auras identify that restriction through their type and text.
- evidence: read
- severity: low
- size: function
- cause: theme overrides discard the generated kind's display cues
- confidence: sure

## Custom leaf kinds are lost in the generated React tree
- where: src/react/stories/presetCode.tsx:30 (nodeProps)
- scenario: Rebuild the Windows tile preset whose app template gives leaves kind app. presetElement passes kind to Panel, whose factory always registers kind panel, so a destination configured to accept app drops rejects those leaves. The JSX also emits a kind prop that Panel's declared props do not accept.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: function
- cause: leaf kind is passed to a component that ignores it
- confidence: sure

## Multiple preset detail sections cross-reference the first section's tabs and panel
- where: src/react/stories/presetCode.tsx:170 (PresetCode)
- scenario: Mount two PresetCode instances for a side-by-side comparison and select Data in the second. Both sections emit the same tab and panel IDs, so the second active panel's accessible name and the second tab's controls reference can resolve to elements in the first section. Each instance needs its own IDs.
- evidence: read
- severity: low
- size: function
- cause: fixed IDs shared by component instances
- confidence: sure

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 10 findings, files read: 3 -->
