## The declarative preset drops container policies that the same preset advertises
- where: src/react/stories/presetCode.tsx:20 (nodeProps)
- scenario: Render a preset with allowsPinning false and autoPrune true, as the tree presets define for stack groups. The generated Zone never receives either policy, so its children can be pinned and its empty group persists, while presetToStore and the Properties tab honor and advertise those policies. autoUnsplit is lost through the same path.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx, src/react/useNodeBinding.ts
- size: design
- cause: missing container policy projection and binding
- confidence: sure

## Multiline preset strings produce invalid JavaScript
- where: src/react/stories/presetCode.tsx:117 (literal)
- scenario: Give a preset pane a two-line title such as "Editor\nPreview". The JSX and Data listings put a physical newline inside a single-quoted string, so the displayed code fails to parse. The rendered preset receives the original string.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: string escaping handles only backslashes and apostrophes
- confidence: sure

## Quoted and entity-like IDs change or break in the JSX listing
- where: src/react/stories/presetCode.tsx:72 (presetJsx)
- scenario: Give a pane the valid string ID 'report"draft' or 'a&amp;b'. The JSX listing inserts the ID between raw double quotes, prematurely ending the attribute in the first case and decoding it to 'a&b' in the second. The element builder preserves both IDs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: direct interpolation into a quoted JSX attribute
- confidence: sure

## Custom leaf kinds disappear in the declarative preset
- where: src/react/stories/presetCode.tsx:30 (nodeProps)
- scenario: Render an existing grid preset whose item template sets kind to 'app' or 'widget'. presetToStore preserves the kind for chrome dispatch and drop filters, but presetElement passes it to Panel, whose factory always registers kind 'panel'. The same generated prop is also invalid against PanelProps in the JSX listing.
- evidence: read
- severity: medium
- fix: src/react/presets.tsx
- size: function
- cause: leaf kind sent to a component that does not support it
- confidence: sure

## The JSX tab emits plain strings where React expects branded node IDs
- where: src/react/stories/presetCode.tsx:72 (presetJsx)
- scenario: Paste the JSX for any bundled preset into a TypeScript consumer. The generated id="…" and parentId="…" props fail type checking against NodeId, although presetElement brands the same IDs before creating elements.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ID conversion applied only to the element builder
- confidence: sure

## Elided array listings introduce a sparse element when copied
- where: src/react/stories/presetCode.tsx:130 (literal)
- scenario: Copy the Data listing of a pack preset with more than eight children. The output has a comma, an omission comment, then another comma before the final child. The JavaScript array therefore includes a hole between the retained children, and passing it to presetTree makes its child map preserve the hole, which later presetNodes visits as undefined and dereferences. The abbreviated example can preserve the omission comment without creating an element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: omission marker participates in comma joining as an element
- confidence: sure

## Preset detail tabs have no arrow-key navigation
- where: src/react/stories/presetCode.tsx:164 (PresetCode)
- scenario: Tab into the Properties tab and press Right Arrow to move to JSX. The focus and selection stay on Properties because the tablist only handles clicks, and Tab visits every tab individually instead of moving out of the tablist from its selected tab.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ARIA tab roles without tablist keyboard behavior
- confidence: sure

## Preset detail instances point their tabs at the same IDs
- where: src/react/stories/presetCode.tsx:170 (PresetCode)
- scenario: Render two preset detail components side by side to compare layouts. The controls on the second section point at the same panel ID as the first, and its panel's aria-labelledby may resolve to the first section's tab.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hard-coded DOM IDs shared across instances
- confidence: sure

## Themed cards conceal the kind that determines where they can be dropped
- where: src/react/stories/board-cards.ts:998 (cardPool)
- scenario: When a themed slot rolls an aura, its displayed type is a theme label such as 'Match — Regret' instead of identifying it as an aura. ExoticBoard displays that label on the card but accepts the aura only on a unit, so a user cannot distinguish the attachment-only card from other themed cards using the printed type. The kind and the theme type are picked independently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: themed type line replaces the mechanical kind
- confidence: sure

## Rounding each run independently silently cuts the last run in smaller pools
- where: src/react/stories/board-cards.ts:931 (themePlan)
- scenario: Request cardPool(30) for a small sample. The land and theme quotas round to 31 slots. The trimming happens before shuffling, so it always cuts the divorce run from two to one even though the run's share calls for two and several other runs are at least as overrepresented by rounding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independent rounding followed by order-biased truncation
- confidence: sure

## Files read
src/react/stories/board-cards.ts
src/react/stories/presetCode.tsx
src/react/stories/share-label.ts

<!-- done: 10 findings, files read: 3 -->
