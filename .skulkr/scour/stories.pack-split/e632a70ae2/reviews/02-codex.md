## Unthemed nonland cards appear in sets reserved for themed runs
- where: src/react/stories/board-cards.ts:1001 (cardPool)
- scenario: The duel board calls cardPool() for 320 cards. The rounded land and theme quotas leave 13 unthemed nonland slots. All nine expansions are occupied, so OPEN_EXPANSIONS falls back to the full list and those cards carry expansion symbols reserved for themed cards. The documented exception is for lands.
- evidence: read
- severity: low
- size: design
- cause: land-only expansion fallback reused for all unthemed slots
- confidence: sure

## Rounding small pools independently can erase later themed runs
- where: src/react/stories/board-cards.ts:931 (themePlan)
- scenario: cardPool(10) initially allocates 12 slots. Truncation removes Under the Sink and Divorce before shuffling, even though each initially rounded to one slot. The fitting step should apportion the available slots by share across all runs instead of always favoring earlier entries.
- evidence: read
- severity: low
- size: function
- cause: independent rounding followed by ordered truncation
- confidence: sure

## Themed cards hide the kind that controls where they can be played
- where: src/react/stories/board-cards.ts:998 (cardPool)
- scenario: A dating card can roll aura or artifact while showing the same type line, such as Profile, on its face. The board renders this type line but routes auras onto units and artifacts into a band. Players need the line to distinguish those placement rules.
- evidence: read
- severity: medium
- size: line
- cause: themed type line replaces the kind-specific type line
- confidence: sure

## The JSX example passes plain strings to branded node ID props
- where: src/react/stories/presetCode.tsx:71 (presetJsx)
- scenario: Paste the Strip story's JSX into a TSX component with Zone and Panel imported. Its root and child id attributes and nested Zone parentId attributes are string literals, which the declared NodeId props reject. The runtime element builder already brands these values with asNodeId.
- evidence: read
- severity: medium
- size: function
- cause: listing omits the runtime builder's ID conversion
- confidence: sure

## Quotes and character references in JSX attributes change or break the example
- where: src/react/stories/presetCode.tsx:72 (presetJsx)
- scenario: A preset leaf with id `panel "A"` produces an attribute whose quote terminates the value early. An id such as `notes &amp; drafts` is decoded by JSX and resolves to a different node from the runtime element. Printed attributes should preserve the original string.
- evidence: read
- severity: low
- size: line
- cause: raw interpolation into JSX attribute syntax
- confidence: sure

## Multiline preset text breaks the emitted JavaScript literal
- where: src/react/stories/presetCode.tsx:117 (literal)
- scenario: Give a preset panel a display title with a line break via titles(). The Data and JSX listings put the actual line break between single quotes, so pasting the displayed code yields an unterminated string. The runtime element retains the original title.
- evidence: read
- severity: low
- size: line
- cause: string escaping covers slashes and quotes only
- confidence: sure

## Elided array listings create a sparse array slot
- where: src/react/stories/presetCode.tsx:130 (literal)
- scenario: Copy the Data tab for the TexturePacker scenario. The listing places both a preceding and a following comma around the elision comment, so the array has a hole between the early sprite nodes and the final node. Using that excerpt as sample preset data passes undefined to presetTree's child builder. The comment should stand between array entries without creating one.
- evidence: read
- severity: medium
- size: function
- cause: comment placeholder joined as an array element
- confidence: sure

## JSX reconstruction discards container pin and cleanup policies
- where: src/react/stories/presetCode.tsx:20 (nodeProps)
- scenario: Rebuild the Golden Layout preset through presetElement or its JSX listing. Its tab groups become ordinary Zones with pinning enabled, and moving the last tab out leaves an empty group because autoPrune was dropped. Nested strip groups also lose autoUnsplit and persist with one child. The store built from the same preset applies all three declared policies.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: design
- cause: preset-to-Zone conversion lacks container policy props
- confidence: sure

## Pack details mix the active viewport and strategy with the authored defaults
- where: src/react/stories/presetCode.tsx:189 (PresetCode)
- scenario: Change the Exotic Pack width and select another packer. The strategy map uses the live store and resized viewport while the table shows the original width and packer, and the JSX tab still builds the original layout. The displayed details need to identify which settings they describe or consistently use the effective settings.
- evidence: read
- severity: low
- fix: src/react/stories/ExoticPack.stories.tsx
- size: function
- cause: live viewport is sent only to the map and the live strategy only to the store
- confidence: sure

## Keyboard users cannot move among the detail tabs with arrow keys
- where: src/react/stories/presetCode.tsx:164 (PresetCode)
- scenario: Focus Properties and press Right Arrow to reach JSX. Focus and selection stay on Properties because the tablist handles clicks only, and pressing Tab advances through every tab before leaving the list. The tablist should support arrow navigation and expose one tab stop.
- evidence: read
- severity: low
- size: function
- cause: missing tablist keyboard and focus handling
- confidence: sure

## Multiple detail panels reuse the same tab and panel IDs
- where: src/react/stories/presetCode.tsx:171 (PresetCode)
- scenario: Render two PresetCode components side by side to compare presets. Each emits the same tab IDs and panel ID, so the second component's aria-controls and aria-labelledby can resolve to elements in the first component. Each instance needs unique IDs.
- evidence: read
- severity: low
- size: function
- cause: document-wide IDs are hardcoded
- confidence: sure

## Files read

src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 11 findings, files read: 3 -->
