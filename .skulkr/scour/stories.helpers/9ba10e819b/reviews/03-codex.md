## Unthemed nonland cards are printed in theme-exclusive sets
- where: src/react/stories/board-cards.ts:1001 (cardPool)
- scenario: The board calls cardPool() with 320 cards. The rounded land and theme slots total 307, leaving 13 unthemed nonland slots. Every expansion is claimed, so those cards draw from all the themed sets, breaking the rule that only the set's theme and its lands appear under that symbol.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards.ts
- size: design
- cause: empty open-set fallback shared by lands and unthemed nonlands
- confidence: sure

## Elided arrays in the Mechanics and Data listings contain an extra hole
- where: src/react/stories/presetCode.tsx:130 (literal)
- scenario: Open Data for a preset with nine or more items in an array. The listing inserts a block comment as an array element and emits a comma after it, so evaluating the excerpt produces a sparse array with an extra empty slot instead of just the displayed entries.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: elision comment joined as an array element
- confidence: sure

## The JSX listing passes plain strings to branded node ID props
- where: src/react/stories/presetCode.tsx:71 (presetJsx)
- scenario: Copy the JSX for any shipped preset into a TypeScript component. The printed id and parentId attributes are string literals, which Zone and Panel reject as NodeId props. The element builder already calls asNodeId for those same props.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: source rendering omits the ID conversion used by the element builder
- confidence: sure

## The JSX projection drops container policies from shipped tree presets
- where: src/react/stories/presetCode.tsx:20 (nodeProps)
- scenario: Rebuild Golden Layout IDE from its JSX, or via presetElement. Its stacks lose autoPrune and allowsPinning: false, and its nested splits lose autoUnsplit. Empty stacks and single-child splits can then remain, and pinning is allowed where the preset disabled it.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx, src/react/presets.tsx
- size: design
- cause: container policy fields omitted from the declarative projection
- confidence: sure

## Quotes and character references in JSX attributes corrupt preset values
- where: src/react/stories/presetCode.tsx:72 (presetJsx)
- scenario: Give a panel the valid ID 'editor"2' or 'editor&amp;preview'. The listing either terminates the JSX attribute early or decodes the character reference into a different ID. The element builder uses the original string in both cases.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: raw strings interpolated into JSX attributes
- confidence: sure

## A multiline preset title makes the generated code invalid
- where: src/react/stories/presetCode.tsx:117 (literal)
- scenario: Give a panel a title with an ordinary line break, such as 'Build\nOutput'. The JSX and Data listings place a raw newline inside a single-quoted JavaScript string, so copying either listing into source produces a syntax error.
- evidence: read
- severity: medium
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: literal escaping covers only backslashes and apostrophes
- confidence: sure

## The preset tablist cannot be operated with arrow keys
- where: src/react/stories/presetCode.tsx:164 (PresetCode)
- scenario: Tab to the selected Properties tab and press Right Arrow. Focus and selection stay put because the tablist only handles clicks. Tab then visits every tab button separately instead of entering the selected panel.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: function
- cause: tab roles without keyboard navigation or managed tab stops
- confidence: sure

## Two preset detail sections produce duplicate tab and panel IDs
- where: src/react/stories/presetCode.tsx:171 (PresetCode)
- scenario: Render two PresetCode sections to compare two layouts. The second section's aria-controls and aria-labelledby reference the same IDs as the first, so assistive technology can resolve them to the other section.
- evidence: read
- severity: low
- fix: src/react/stories/presetCode.tsx
- size: line
- cause: static IDs reused across component instances
- confidence: sure

## Two card name generators form incorrect English plurals
- where: src/react/stories/board-cards.ts:449 (nameOf), src/react/stories/board-cards.ts:505 (spellName)
- scenario: When either "of" name branch picks Reliquary or Aegis from the built-in noun list, the printed suffix is "of Reliquarys" or "of Aegiss". The grammar needs the actual plural of each noun for this branch.
- evidence: read
- severity: low
- fix: src/react/stories/board-cards.ts
- size: function
- cause: unconditional s suffix
- confidence: sure

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 9 findings, files read: 3 -->
