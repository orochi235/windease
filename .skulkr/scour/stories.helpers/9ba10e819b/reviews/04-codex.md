## Generated JSX passes plain strings to branded node ID props
- where: src/react/stories/presetCode.tsx:71 (presetJsx)
- scenario: Copy the first Exotic Strip preset's JSX into a TypeScript story using the shipped Zone and Panel. The listing supplies quoted strings to id and parentId, which require NodeId, so the example fails type checking. presetElement already converts those values with asNodeId.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: listing omits ID conversion
- confidence: sure

## JSX generation loses a preset's container lifecycle and pinning policies
- where: src/react/stories/presetCode.tsx:20 (nodeProps)
- scenario: Generate JSX or elements for the Golden Layout IDE preset. Its stack containers declare autoPrune and disallow pinning, and its split groups can declare autoUnsplit. The generated Zones use default policies, so empty groups survive, an eligible one-child split group stays wrapped, and pinning is allowed where the preset refuses it.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: design
- cause: container policies missing from the Zone binding
- confidence: sure

## Elided arrays in preset code contain an extra empty slot
- where: src/react/stories/presetCode.tsx:130 (literal)
- scenario: Open Data for a large Exotic Pack preset and copy one of the shortened child arrays. The listing places a comma on both sides of the elision comment, producing a sparse array. When presetTree spreads those children, the hole becomes undefined and building that child throws. The comment should separate the retained entries without creating an array element.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omission comment formatted as an array element
- confidence: sure

## A multiline title makes the generated code invalid
- where: src/react/stories/presetCode.tsx:117 (literal)
- scenario: Give an Exotic preset a two-line pane title through the documented titles helper. The JSX and Data tabs emit a raw line break between single quotes, so the copied source fails to parse instead of rebuilding the title.
- evidence: read
- severity: low
- fix:
- size: line
- cause: string literal escaping omits line terminators
- confidence: sure

## Quotes and entities in a kind label are interpreted as JSX syntax
- where: src/react/stories/presetCode.tsx:72 (presetJsx)
- scenario: Use a free-form kind such as 'tool "preview"' in a preset. presetElement passes the label through, but the listing closes the attribute at the inner quote and produces invalid JSX. A label containing the literal text '&amp;' would instead change value when parsed as a JSX attribute.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw text interpolated into quoted JSX attributes
- confidence: sure

## Preset detail tabs lack keyboard tab navigation
- where: src/react/stories/presetCode.tsx:165 (PresetCode)
- scenario: Focus Properties and press Right Arrow to reach JSX. Nothing happens because the tab list handles only clicks, and Tab visits every inactive tab before leaving the list. Keyboard focus should move between tabs with the arrow keys and enter the list at the selected tab.
- evidence: read
- severity: low
- fix:
- size: function
- cause: tab roles without keyboard focus management
- confidence: sure

## A root leaf preset generates a Panel that throws on mount
- where: src/react/stories/presetCode.tsx:55 (presetElement)
- scenario: Translate a Golden Layout config whose root is a single component. The converter emits a parentless leaf and presetToStore registers it successfully. The JSX helper emits a standalone Panel, whose factory throws because it requires a parent. The JSX listing emits the same unusable tree.
- evidence: read
- severity: low
- fix:
- size: design
- cause: every leaf is mapped to a parent-required component
- confidence: sure

## Non-land filler cards wear expansion symbols reserved for themed runs
- where: src/react/stories/board-cards.ts:1001 (cardPool)
- scenario: The default 320-card pool rounds to 99 land slots and 208 themed slots, leaving 13 unthemed non-lands. Because every expansion belongs to a run, OPEN_EXPANSIONS falls back to all expansion IDs and all 13 filler cards wear a run's badge. The stated exception for drawing from the full bank applies to lands.
- evidence: read
- severity: low
- fix:
- size: function
- cause: expansion fallback shared by lands and unthemed non-lands
- confidence: sure

## Themed cards hide the kind that determines where they can be played
- where: src/react/stories/board-cards.ts:998 (cardPool)
- scenario: A themed aura receives a type line such as “Profile” and theme text that need not mention attachment. The board prints that line and text, but applies the hidden aura kind to accept the card only on a unit. A spell or enchantment can print the same type line and has different drop rules. The face needs to identify the playable kind alongside the theme wording.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: themed type replaces the gameplay type
- confidence: sure

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 9 findings, files read: 3 -->
